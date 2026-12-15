import { holdLock, withLock, withSettingsLock } from './settings-lock';
import { camt054, type Credit } from './camt';
import { execFileSync } from 'child_process';
import { randomUUID } from 'crypto';
import type { CallTheApi } from '../screenplay/abilities';
import { inDays } from './dates';
import { sessionToken } from './session';

// the empty instance's backend (playwright.config.ts)
const EMPTY_INSTANCE_API = 'http://localhost:3103/api/v1';

// The backend deletes draft statements only; a sent one would keep its tenant, apartment and building (O-38).
// The URL is always set: `bun run` would read the development database's from backend/.env
const e2eScript = (script: string, args: string[]) =>
	execFileSync('bun', ['run', script, ...args], {
		cwd: 'backend',
		env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL || 'postgresql://dwello:dwello@localhost:5432/dwello_e2e' }
	});
const purgeStatements = (tokens: string[]) => e2eScript('e2e-purge-statements', tokens);

// Scenario-scoped test data: Gherkin names map to names with 12 random hex digits, and everything is removed afterwards.
export function testData(api: CallTheApi) {
	const names = new Map<string, string>();
	const ids = new Map<string, string>();
	const post = (path: string, data: object) => api.post(path, data);
	const get = (path: string) => api.get(path);
	const put = (path: string, data: object) => api.put(path, data);
	const remove = (path: string) => api.remove(path);
	const extras: string[] = []; // invoices and configuration records, removed before their building
	const restores: (() => Promise<unknown>)[] = []; // predefined records a scenario changed
	// the IBAN with the Firmenadresse it needs (#450), the same in every scenario
	const accountOf = (iban: string) => ({
		company_name: 'Muster Immobilien AG',
		company_address: 'Bahnhofstrasse 1',
		company_postal_code: '8001',
		company_city: 'Zürich',
		iban: iban.replace(/\s/g, '')
	});
	// #1166: the Kontoinhaber a scenario saved, set back to the Absender
	const restoreAccountHolder = () =>
		restores.push(() =>
			put('config', { account_holder_name: '', account_holder_address: '', account_holder_postal_code: '', account_holder_city: '' })
		);
	const tokens: string[] = [];
	const unique = (title: string) => {
		// 12 hex digits without hyphens: Firefox and WebKit do not break a UUID's digit groups, so a full UUID in a name
		// made pages wider than 390 px there (#424); 48 bits keep the names of one run apart
		const token = randomUUID().replaceAll('-', '').slice(0, 12);
		const name = `${title} ${token}`;
		names.set(title, name);
		tokens.push(token); // a title seeded twice («Talblick» of the screen examples) keeps both for the cleanup
		return name;
	};

	async function addCategory(title: string, fields: (name: string) => object, name = unique(title)) {
		const category = await post('categories', { name, nameDE: name, ...fields(name) });
		ids.set(title, category.id);
		extras.push(`categories/${category.id}`);
	}

	// A predefined category by its German name
	async function predefinedCategory(categoryName: string): Promise<{ id: string; isAllowedUtilityCost: boolean }> {
		return (await get('categories?limit=100')).categories.find((c: { nameDE: string }) => c.nameDE === categoryName);
	}

	// The tenant's statement of the year, also one a run created
	// the statement of that year; with a status, the one in that status (a replaced one and its correction share the year)
	async function statementOf(tenantTitle: string, year: number, status?: string) {
		const { data } = await get(`statements?tenantId=${ids.get(tenantTitle)}&limit=100`);
		return data.find(
			(s: { periodStart: string; status: string }) =>
				s.periodStart.startsWith(`${year}`) && (!status || s.status === status)
		);
	}

	async function removeContracts(filter: string) {
		for (const contract of (await get(`contracts?${filter}&limit=100`)).contracts) {
			await remove(`contracts/${contract.id}?confirmMistake=true`); // a started one too (#116)
		}
	}

	async function removeTenants(token: string) {
		for (const tenant of (await get(`tenants?search=${token}`)).tenants) {
			for (const statement of (await get(`statements?tenantId=${tenant.id}&limit=100`)).data) {
				await remove(`statements/${statement.id}`);
			}
			await removeContracts(`tenantId=${tenant.id}`);
			await remove(`tenants/${tenant.id}`);
		}
	}

	async function removeHeatingProfiles(token: string) {
		for (const profile of (await get(`heating-profiles?search=${token}`)).data) {
			await remove(`heating-profiles/${profile.id}`);
		}
	}

	async function removeDistributionKeys(token: string) {
		for (const key of (await get(`distribution-keys?search=${token}`)).data) {
			await remove(`distribution-keys/${key.id}`);
		}
	}

	async function removeCategories(token: string) {
		for (const category of (await get(`categories?search=${token}`)).categories) {
			await remove(`categories/${category.id}`);
		}
	}

	async function invoice(
		buildingTitle: string,
		{ categoryId, distributionKeyId, ...values }: { categoryId?: string; distributionKeyId?: string; [field: string]: unknown },
		description: string,
		amount: string,
		invoiceDate: string
	) {
		const keys = (await get('distribution-keys')).data;
		const created = await post('invoices', {
			buildingId: ids.get(buildingTitle),
			categoryId: categoryId ?? (await get('categories?search=Caretaker')).categories[0].id,
			distributionKeyId: distributionKeyId ?? keys.find((k: { name: string }) => k.name === 'Per Area (m²)').id,
			billingEntityName: 'Muster AG',
			description,
			amount,
			invoiceDate,
			isValidUtilityCost: true,
			...values
		});
		extras.unshift(`invoices/${created.id}`);
		return created.id as string;
	}

	async function removeBuildings(token: string) {
		for (const building of (await get(`buildings?search=${token}`)).buildings) {
			for (const apartment of (await get(`apartments?buildingId=${building.id}&limit=100`)).apartments) {
				await removeContracts(`apartmentId=${apartment.id}`);
				await remove(`apartments/${apartment.id}`);
			}
			// Invoices entered through the UI
			for (const invoice of (await get(`invoices?buildingId=${building.id}&limit=100`)).invoices) {
				await remove(`invoices/${invoice.id}`);
			}
			await remove(`buildings/${building.id}`);
		}
	}

	return {
		names,
		idOf: (key: string) => ids.get(key),
		backend: api, // the backend API as the signed-in Liegenschaftsverwalter (API protocol driver)
		unique,

		// a search term with Gherkin names in it: each name becomes the scenario's name ("Seepark B1")
		withNames: (text: string) =>
			[...names.keys()]
				.sort((a, b) => b.length - a.length)
				.reduce((term, title) => term.replace(title, names.get(title)!), text),

		// «6003 Luzern» gives the building its own postcode, a place alone 8400
		async building(title: string, place: string, street?: string) {
			const [, postalCode = '8400', city] = place.match(/^(?:(\d{4}) )?(.+)$/)!;
			const building = await post('buildings', {
				name: unique(title),
				address: street ? unique(street) : 'Testweg 1',
				postalCode,
				city,
				canton: 'ZH'
			});
			ids.set(title, building.id);
		},

		async buildingCoordinates(title: string) {
			await put(`buildings/${ids.get(title)}`, { latitude: '47.5000000', longitude: '8.7200000' });
		},

		async apartment(buildingTitle: string, number: string, status: string, area = '70', floor = 1) {
			const apartment = await post('apartments', {
				buildingId: ids.get(buildingTitle),
				number,
				floor,
				area,
				rooms: '3.5',
				status
			});
			ids.set(number, apartment.id);
		},

		// #1284: the apartment no longer exists from that day
		async discontinueApartment(number: string, discontinuedFrom: string) {
			await put(`apartments/${ids.get(number)}`, { discontinuedFrom });
		},

		// #1301: a new Fläche and Zimmeranzahl from that day
		async changeApartmentSize(number: string, sizeFrom: string, area: string, rooms: string) {
			await put(`apartments/${ids.get(number)}`, { area, rooms, sizeFrom });
		},

		// #1328: Fläche and Zimmeranzahl corrected, without a day
		async correctApartmentSize(number: string, area: string, rooms: string) {
			await put(`apartments/${ids.get(number)}`, { area, rooms });
		},

		async tenant(title: string) {
			const [, token] = unique(title).split(/ (?=[^ ]+$)/);
			const tenant = await post('tenants', { firstName: title, lastName: token });
			ids.set(title, tenant.id);
		},

		async contract(
			tenantTitle: string,
			apartmentNumber: string,
			contract: {
				startDate: string;
				endDate?: string;
				baseRent: string;
				additionalRent?: string;
				monthlyAdvancePayment?: string;
			}
		) {
			const created = await post('contracts', {
				tenantId: ids.get(tenantTitle),
				apartmentId: ids.get(apartmentNumber),
				additionalRent: '0',
				monthlyAdvancePayment: '0',
				// agreed unless a scenario says otherwise: the amounts of the statement scenarios include the run's fee (#89)
				managementFeeAgreed: true,
				...contract
			});
			ids.set(`Mietvertrag ${tenantTitle}`, created.id);
			ids.set(`Wohnung von ${tenantTitle}`, created.apartmentId);
		},

		// «Verwaltungspauschale vereinbart» on the contract, with its own rate or the run's (#89)
		async managementFee(tenantTitle: string, agreed: boolean, percent?: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, {
				managementFeeAgreed: agreed,
				managementFeePercent: percent ?? null
			});
		},

		// #464: from a day on, or for the whole contract without one
		async advancePayment(tenantTitle: string, monthlyAdvancePayment: string, advancePaymentFrom?: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { monthlyAdvancePayment, advancePaymentFrom });
		},

		// «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524), as the contract API takes it
		async rentBasis(tenantTitle: string, basis: Record<string, string>) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, basis);
		},

		// «Nebenkostenpauschale»: counts in «Monatlich total», never billed (#429)
		async flatRateUtilityCharge(tenantTitle: string, flatRateUtilityCharge: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { flatRateUtilityCharge });
		},

		// #1518: a Mietzinsdepot of that amount, «Hinterlegt», with the details given
		async deposit(tenantTitle: string, amount: string, details: { paidOn?: string; bank?: string; account?: string } = {}) {
			const deposit = { amount, bank: null, account: null, paidOn: null, ...details, status: 'held', statusOn: null };
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}/deposit`, deposit);
		},

		// «Abgerechnet bis»: up to that day the Nebenkosten are billed outside Dwello (#133)
		async billedUntil(tenantTitle: string, billedUntil: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { billedUntil });
		},

		// Whether the contract agrees a category (#91): an own category by its title, else a predefined one by its German name
		// #368: agreed only from a day
		async agreement(tenantTitle: string, categoryTitle: string, agreed: boolean, from?: string) {
			const categoryId = ids.get(categoryTitle) ?? (await predefinedCategory(categoryTitle)).id;
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}/agreements`, { categoryId, agreed, ...(from && { from }) });
		},

		// A whole year, or the period given (a statement of a shorter period is still named by its year)
		async statement(
			tenantTitle: string,
			buildingTitle: string,
			year: number,
			heatingProfileTitle?: string,
			period?: [string, string],
			managementFeePercent?: number
		) {
			const statement = await post('statements/generate', {
				contractId: ids.get(`Mietvertrag ${tenantTitle}`),
				buildingId: ids.get(buildingTitle),
				periodStart: period?.[0] ?? `${year}-01-01`,
				periodEnd: period?.[1] ?? `${year}-12-31`,
				heatingProfileId: heatingProfileTitle && ids.get(heatingProfileTitle),
				managementFeePercent
			});
			ids.set(`Abrechnung ${tenantTitle} ${year}`, statement.id);
		},

		// Unique per scenario: tenants of parallel scenarios must not share an address; the mail catcher refuses
		// abgewiesen.dwello.test
		async email(tenantTitle: string, domain = 'dwello.test') {
			const email = `${ids.get(tenantTitle)}@${domain}`;
			await put(`tenants/${ids.get(tenantTitle)}`, { email });
			names.set(`E-Mail ${tenantTitle}`, email);
		},

		async phone(tenantTitle: string, phone: string) {
			await put(`tenants/${ids.get(tenantTitle)}`, { phone });
		},

		// E-mail address and postal address, so both channels can deliver
		async language(tenantTitle: string, language: string) {
			await put(`tenants/${ids.get(tenantTitle)}`, { language });
		},

		async correspondence(tenantTitle: string, channel: 'email' | 'letter') {
			const email = `${ids.get(tenantTitle)}@dwello.test`;
			await put(`tenants/${ids.get(tenantTitle)}`, {
				email,
				address: 'Ahornweg 3',
				postalCode: '8400',
				city: 'Winterthur',
				correspondenceChannel: channel
			});
			names.set(`E-Mail ${tenantTitle}`, email);
		},

		// No postal address: the tenant gets documents by e-mail, the only way the backend allows it (H-28, #717)
		async noAddress(tenantTitle: string) {
			await put(`tenants/${ids.get(tenantTitle)}`, {
				email: `${ids.get(tenantTitle)}@dwello.test`,
				address: null,
				postalCode: null,
				city: null,
				correspondenceChannel: 'email'
			});
		},

		// A Korrespondenzadresse by letter, abroad when a country code is given (#102)
		async address(tenantTitle: string, address: string, postalCode: string, city: string, country: string) {
			await put(`tenants/${ids.get(tenantTitle)}`, { address, postalCode, city, country, correspondenceChannel: 'letter' });
		},

		// The building's address still stored as the tenant's, written differently, as a landlord types it (A-5, #114)
		async buildingAddress(tenantTitle: string, buildingTitle: string) {
			const building = await get(`buildings/${ids.get(buildingTitle)}`);
			await put(`tenants/${ids.get(tenantTitle)}`, {
				address: ` ${building.address.toUpperCase()}  `,
				postalCode: building.postalCode,
				city: building.city,
				correspondenceChannel: 'letter'
			});
		},

		async noEmail(tenantTitle: string) {
			await put(`tenants/${ids.get(tenantTitle)}`, { email: null });
		},

		// A PDF the Liegenschaftsverwalter uploaded to the tenant
		async upload(tenantTitle: string, title: string) {
			const content = Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64');
			const { id } = await post(`tenants/${ids.get(tenantTitle)}/documents`, { title, fileName: `${title}.pdf`, content });
			ids.set(`Dokument ${tenantTitle} ${title}`, id);
		},

		// an Übergabeprotokoll without entries, stored with the tenant's documents (#1521)
		async handover(tenantTitle: string, kind: 'move_in' | 'move_out', handoverDate: string) {
			await post(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}/handover`, {
				kind,
				handoverDate,
				present: '',
				entries: [],
				meters: { electricity: '', water: '', heating: '' },
				keys: null,
				remarks: ''
			});
		},

		async removeDocument(tenantTitle: string, title: string) {
			await remove(`documents/${ids.get(`Dokument ${tenantTitle} ${title}`)}`);
		},

		async remind(tenantTitle: string, year: number) {
			const { document } = await post(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/reminders`, {});
			ids.set(`Mahnung ${tenantTitle} ${year}`, document.id);
		},

		// Global setting: every scenario that needs one uses the same IBAN and Firmenadresse (the one of «Absender und
		// Fristen hinterlegen»), so parallel runs agree; an IBAN is saved only with the Firmenadresse (#450)
		async iban(iban: string) {
			await withSettingsLock(() => put('config', accountOf(iban)));
		},

		// #1166: the Kontoinhaber of the IBAN, other than the Absender, for a scenario tagged @einstellungen-global (it holds
		// the settings lock already); set back to the Absender afterwards
		async accountHolder(iban: string, name: string, street: string, place: string) {
			const [postalCode, ...city] = place.split(' ');
			restoreAccountHolder();
			await put('config', {
				...accountOf(iban),
				account_holder_name: name,
				account_holder_address: street,
				account_holder_postal_code: postalCode,
				account_holder_city: city.join(' ')
			});
		},

		// #690: an IBAN stored before #450 required the Firmenadresse; only for a scenario on the fresh installation
		// (@frische-installation): every PDF with a Zahlteil of the others would be refused
		async ibanWithoutCompanyAddress(iban: string) {
			await put('config', accountOf(iban));
			for (const key of ['company_name', 'company_postal_code', 'company_city']) await remove(`config/${key}`);
			restores.push(() => remove('config/iban'), () => remove('config/company_address'));
		},

		// #690 (persona Weber 690 W-1, W-2): a part of the stored addresses removed since, which the save refuses with an
		// IBAN; only for a scenario on the fresh installation (@frische-installation). Afterwards the installation is as
		// before the scenario (review 690-5 C-8): the Kontoinhaber cleared by restoreAccountHolder of the step that stored
		// him, the IBAN and the Firmenadresse it was stored with (accountOf) removed
		async withoutSetting(key: string) {
			await remove(`config/${key}`);
			restores.push(async () => {
				for (const stored of Object.keys(accountOf(''))) await remove(`config/${stored}`);
			});
		},

		// #1166: a scenario that saves a Kontoinhaber through the settings sets it back to the Absender afterwards
		restoreAccountHolder,

		// #465: the Verwaltung's phone and e-mail in the PDF header; global, so every scenario sets the same (as the IBAN)
		async contact(phone: string, email: string) {
			await withSettingsLock(() => put('config', { company_phone: phone, company_email: email }));
		},

		async removeBuilding(title: string) {
			await remove(`buildings/${ids.get(title)}`);
		},

		// a statement seeded here, or one a run created
		async removeStatement(tenantTitle: string, year: number) {
			await remove(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`) ?? (await statementOf(tenantTitle, year)).id}`);
		},

		// the statement the scenario made, else the one a run made; a berichtigte Abrechnung shares its year (#403)
		async statementNumber(tenantTitle: string, year: number, status?: string): Promise<string> {
			const id = status ? undefined : ids.get(`Abrechnung ${tenantTitle} ${year}`);
			return (id ? await get(`statements/${id}`) : await statementOf(tenantTitle, year, status)).statementNumber;
		},

		async statementPdf(tenantTitle: string, year: number) {
			await post(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/generate-pdf`, {});
		},

		async paymentDeadline(tenantTitle: string, year: number, date: string) {
			await put(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}`, { paymentDeadline: date });
		},

		async contractEnd(tenantTitle: string, endDate: string) {
			// a precondition, as the landlord confirmed it: an end before today needs the confirmation (#788)
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { endDate, confirmPastEnd: true });
		},

		// an open-ended contract ended by notice, as «Mietvertrag beenden» stores it
		async notice(tenantTitle: string, endDate: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, {
				endDate,
				terminated: true,
				confirmPastEnd: true
			});
		},

		// an open-ended contract ended by an Aufhebungsvereinbarung, as «Mietvertrag beenden» stores it (#1148)
		async endByAgreement(tenantTitle: string, endDate: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, {
				endDate,
				terminated: true,
				byAgreement: true,
				confirmPastEnd: true
			});
		},

		// the tenant left after an agreed end, as «Mieter ist ausgezogen» stores it (A-6, #115)
		async movedOut(tenantTitle: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { movedOut: true });
		},

		// sent as a landlord sends a letter: Dwello keeps the PDF as sent as its Dokument (#449, #524); needs the IBAN
		async deliverByLetter(tenantTitle: string, year: number) {
			await post(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/send`, { byLetter: true });
		},

		// #1516: a payment taken over from a bank statement, with the bank's reference `bankRef`
		async paymentImported(tenantTitle: string, year: number, credit: Omit<Credit, 'statementId'>) {
			const statementId = ids.get(`Abrechnung ${tenantTitle} ${year}`)!;
			await post('statements/payment-import', { files: [camt054([{ ...credit, statementId }])], confirm: true });
		},

		// `which`: the key of the statement, «Berichtigte Abrechnung» for the one that replaced it (#447)
		async sendStatement(tenantTitle: string, year: number, which = 'Abrechnung') {
			await put(`statements/${ids.get(`${which} ${tenantTitle} ${year}`)}/status`, { status: 'sent' });
		},

		// «Nicht berichtigen» of the tenant's statement of the year (#454)
		async declineCorrection(tenantTitle: string, year: number) {
			await post(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/decline-correction`, {});
		},

		async contractStart(tenantTitle: string, startDate: string) {
			await put(`contracts/${ids.get(`Mietvertrag ${tenantTitle}`)}`, { startDate });
		},

		// #120: the statement is replaced; `correct` also creates its berichtigte Abrechnung; `paidAmount`: «Bereits
		// bezahlt» on it (#403)
		async replaceStatement(tenantTitle: string, year: number, correct = false, paidAmount?: string) {
			const id = ids.get(`Abrechnung ${tenantTitle} ${year}`);
			await post(`statements/${id}/replace`, paidAmount ? { paidAmount } : {});
			if (correct) await this.correctStatement(tenantTitle, year);
		},

		async correctStatement(tenantTitle: string, year: number) {
			const id = ids.get(`Abrechnung ${tenantTitle} ${year}`);
			ids.set(`Berichtigte Abrechnung ${tenantTitle} ${year}`, (await post(`statements/${id}/correction`, {})).id);
		},

		async resetPayment(tenantTitle: string, year: number) {
			await post(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/payment-reset`, {});
		},

		// paid today, the earliest day a statement sent today allows (#138)
		// `paidAmount` below the open amount: a part payment, the statement stays open (#959)
		async markPaid(tenantTitle: string, year: number, which = 'Abrechnung', paidAmount?: string) {
			await put(`statements/${ids.get(`${which} ${tenantTitle} ${year}`)}/status`, { status: 'paid', paidDate: inDays(0), paidAmount });
		},

		// #999: a payment on a given day, a part payment when below the open amount (#959)
		async paymentOn(tenantTitle: string, year: number, paidDate: string, paidAmount: string) {
			await put(`statements/${ids.get(`Abrechnung ${tenantTitle} ${year}`)}/status`, { status: 'paid', paidDate, paidAmount });
		},

		// Monthly shares January..December in percent
		// A profile of the scenario, or a predefined one by its German name: named explicitly, never the preselection, which
		// a parallel scenario's own profile can take (own profiles are listed first)
		async heatingProfileId(title: string) {
			const profiles: { id: string; nameDE: string | null }[] = (await get('heating-profiles?limit=100')).data;
			return ids.get(title) ?? profiles.find((profile) => profile.nameDE === title)!.id;
		},

		async heatingProfile(title: string, monthly: number[]) {
			const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
			const profile = await post('heating-profiles', {
				name: unique(title),
				...Object.fromEntries(months.map((month, i) => [`${month}Pct`, monthly[i]]))
			});
			ids.set(title, profile.id);
			extras.push(`heating-profiles/${profile.id}`);
		},

		// The landlord saves names in other languages for an own profile later, e.g. { nameFR: '…' } (#689)
		async translateHeatingProfile(title: string, translations: object) {
			await put(`heating-profiles/${ids.get(title)}`, translations);
		},

		// The landlord renames an own profile later (#229)
		async renameHeatingProfile(title: string, newTitle: string) {
			await put(`heating-profiles/${ids.get(title)}`, { name: unique(newTitle) });
		},

		// The landlord changes the monthly shares of an own profile later (#209)
		async changeHeatingProfile(title: string, monthly: number[]) {
			const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
			await put(`heating-profiles/${ids.get(title)}`, Object.fromEntries(months.map((month, i) => [`${month}Pct`, monthly[i]])));
		},

		// Heating costs of the building, distributed by area
		async heatingInvoice(buildingTitle: string, amount: string, year: number) {
			const heating = (await get('categories?limit=100')).categories.find((c: { name: string }) => c.name === 'Heating');
			await invoice(buildingTitle, { categoryId: heating.id }, `Heizöl ${year}`, amount, `${year}-06-30`);
		},

		// The landlord records that the building has no tank or that its tank is decommissioned (#72)
		async noTank(buildingTitle: string) {
			await put(`buildings/${ids.get(buildingTitle)}`, { noTank: true });
		},

		// The building's own Abrechnungsperiode (#1088)
		async accountingPeriod(buildingTitle: string, accountingPeriod: 'calendar' | 'july-june' | 'november-october') {
			await put(`buildings/${ids.get(buildingTitle)}`, { accountingPeriod });
		},

		// A Tankbestand recorded anew for its day, e.g. corrected after a statement (#454)
		async changeFuelStock(buildingTitle: string, readingDate: string, amount: string) {
			const building = ids.get(buildingTitle);
			const stocks: { id: string; readingDate: string; categoryId: string }[] = await get(`buildings/${building}/fuel-stocks`);
			const old = stocks.find((s) => s.readingDate === readingDate)!;
			await remove(`buildings/${building}/fuel-stocks/${old.id}`);
			await post(`buildings/${building}/fuel-stocks`, { readingDate, amount, categoryId: old.categoryId });
		},

		// Value of the heating oil in the building's tank on a reading day (removed with the building)
		async fuelStock(buildingTitle: string, readingDate: string, amount: string) {
			const heating = (await get('categories?limit=100')).categories.find((c: { name: string }) => c.name === 'Heating');
			await post(`buildings/${ids.get(buildingTitle)}/fuel-stocks`, { readingDate, amount, categoryId: heating.id });
		},

		// Invoice in an own category or a predefined one given by its German name, distributed by area; optionally the
		// period it bills
		async invoiceOn(buildingTitle: string, categoryName: string, amount: string, date: string, service?: [string, string]) {
			const categoryId = ids.get(categoryName) ?? (await predefinedCategory(categoryName)).id;
			const period = service && { servicePeriodStart: service[0], servicePeriodEnd: service[1] };
			const id = await invoice(buildingTitle, { categoryId, ...period }, `${categoryName} ${date}`, amount, date);
			ids.set(`Rechnung ${categoryName} ${date}`, id);
			return id;
		},

		// #1126: an invoice the landlord bears alone, in a predefined category given by its German name
		async nonAllocableInvoiceOn(buildingTitle: string, categoryName: string, amount: string, date: string) {
			const category = await predefinedCategory(categoryName);
			const values = { categoryId: category.id, isValidUtilityCost: false };
			ids.set(`Rechnung ${categoryName} ${date}`, await invoice(buildingTitle, values, `${categoryName} ${date}`, amount, date));
		},

		// Invoice in a predefined category distributed by another predefined key, given by its German name (#770)
		async invoiceOnByKey(buildingTitle: string, categoryName: string, amount: string, date: string, keyName: string) {
			const category = await predefinedCategory(categoryName);
			const key = (await get('distribution-keys?limit=100')).data.find((k: { nameDE: string }) => k.nameDE === keyName);
			const id = await invoice(buildingTitle, { categoryId: category.id, distributionKeyId: ids.get(keyName) ?? key.id }, `${categoryName} ${date}`, amount, date);
			ids.set(`Rechnung ${categoryName} ${date}`, id);
		},

		// A recorded invoice deleted afterwards, e.g. one recorded twice (#454)
		async deleteInvoice(key: string) {
			await remove(`invoices/${ids.get(key)}`);
		},

		// An apartment deleted in another tab while its page is open (#1257)
		async deleteApartment(number: string) {
			await remove(`apartments/${ids.get(number)}`);
		},

		// A recorded invoice that costs another amount afterwards
		async invoiceAmount(key: string, amount: string) {
			await put(`invoices/${ids.get(key)}`, { amount });
		},

		// A recorded invoice that gets its Leistungszeitraum afterwards (#335)
		async invoiceServicePeriod(key: string, servicePeriodStart: string, servicePeriodEnd: string) {
			await put(`invoices/${ids.get(key)}`, { servicePeriodStart, servicePeriodEnd });
		},

		async predefinedCategoryId(categoryName: string): Promise<string> {
			return (await predefinedCategory(categoryName)).id;
		},

		// A predefined category given by its German name, saved with another allocability; restored afterwards. Saving it
		// as not umlagefähig also marks its invoices so, which the restore does not undo: use a category no scenario bills
		async predefinedCategoryAllowance(categoryName: string, isAllowedUtilityCost: boolean) {
			const category = await predefinedCategory(categoryName);
			await put(`categories/${category.id}`, { isAllowedUtilityCost });
			restores.push(() => put(`categories/${category.id}`, { isAllowedUtilityCost: category.isAllowedUtilityCost }));
		},

		category: (title: string, isAllowedUtilityCost: boolean, translations: object = {}) =>
			addCategory(title, () => ({ isAllowedUtilityCost, ...translations })),
		categoryWithSortOrder: (title: string, sortOrder: number) => addCategory(title, () => ({ isAllowedUtilityCost: true, sortOrder })),
		// #1123: an allocable category the list shows right after another one, whatever other workers add or remove:
		// its name is the other's with the rest of its title, and only names that begin with the other's sort in between
		async categoryRightAfter(title: string, before: string) {
			const name = `${names.get(before)} ${title.slice(before.length).trim()}`;
			names.set(title, name);
			await addCategory(title, () => ({ isAllowedUtilityCost: true }), name);
		},

		// An own allocable category shared like heating, not marked as fuel (#100)
		heatingCategory: (title: string) => addCategory(title, () => ({ isAllowedUtilityCost: true, isHeatingCost: true })),
		fuelCategory: (title: string) => addCategory(title, () => ({ isAllowedUtilityCost: true, isHeatingCost: true, isFuel: true })),

		// An own fuel category with a Tankbestand of the building; the reading goes before the category (#100)
		async fuelCategoryWithStock(buildingTitle: string, categoryTitle: string) {
			await addCategory(categoryTitle, () => ({ isAllowedUtilityCost: true, isHeatingCost: true, isFuel: true }));
			const path = `buildings/${ids.get(buildingTitle)}/fuel-stocks`;
			const stock = await post(path, { readingDate: '2025-12-31', amount: '900.00', categoryId: ids.get(categoryTitle) });
			extras.unshift(`${path}/${stock.id}`);
		},

		async categoryAllowance(title: string, isAllowedUtilityCost: boolean) {
			await put(`categories/${ids.get(title)}`, { isAllowedUtilityCost });
		},

		// An own category whose English name is its German one, as an own «Internet» would have
		categoryNamedAlikeInEnglish: (title: string, description: string) =>
			addCategory(title, (name) => ({ nameEN: name, description, isAllowedUtilityCost: true })),

		async invoiceInCategory(buildingTitle: string, categoryTitle: string) {
			await invoice(buildingTitle, { categoryId: ids.get(categoryTitle) }, 'Reinigung Q1', '450.00', '2026-03-31');
		},

		// Invoice without a Kategorie, distributed by area: billed as «Nicht kategorisiert»
		async invoiceWithoutCategory(buildingTitle: string, amount: string, date: string, description = `Ohne Kategorie ${date}`) {
			await invoice(buildingTitle, {}, description, amount, date).then((id) => put(`invoices/${id}`, { categoryId: null }));
		},

		// Invoice in an own category, distributed by area
		async invoiceInOwnCategory(buildingTitle: string, categoryTitle: string, amount: string, date: string) {
			ids.set(`Rechnung ${categoryTitle} ${date}`, await invoice(buildingTitle, { categoryId: ids.get(categoryTitle) }, `${categoryTitle} ${date}`, amount, date));
		},

		// Invoice of a supplier, in an own category the scenario created or a predefined one given by its German name,
		// dated today with a Beleg as «Rechnungen hochladen» creates it: the file and what the KI saw on it
		async supplierInvoice(
			supplier: string,
			buildingTitle: string,
			amount: string,
			description: string,
			categoryName: string,
			beleg?: { fileName: string; deductedAmount: string; nonAllocableItems: boolean }
		) {
			const category: { id: string; isAllowedUtilityCost: boolean } = ids.has(categoryName)
				? await get(`categories/${ids.get(categoryName)}`)
				: await predefinedCategory(categoryName);
			const content = Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64');
			const id = await invoice(
				buildingTitle,
				{
					categoryId: category.id,
					billingEntityName: unique(supplier),
					isValidUtilityCost: category.isAllowedUtilityCost,
					...(beleg && { beleg: { ...beleg, content } })
				},
				description,
				amount,
				inDays(0)
			);
			ids.set(`Rechnung ${supplier}`, id);
		},

		// The Protokoll's entries about the category, deleted as another tab or visitor would (#357)
		async removeAuditEntriesOfCategory(title: string) {
			for (const entry of (await get('audit-log')).data) {
				if (entry.details.categoryId === ids.get(title)) await remove(`audit-log/${entry.id}`);
			}
		},

		async invoiceDate(supplier: string, invoiceDate: string) {
			await put(`invoices/${ids.get(`Rechnung ${supplier}`)}`, { invoiceDate });
		},

		async invoiceAllocable(supplier: string, isValidUtilityCost: boolean) {
			await put(`invoices/${ids.get(`Rechnung ${supplier}`)}`, { isValidUtilityCost });
		},

		// An invoice recorded before the Verteilschlüssel was required (#379): the backend refuses to remove it
		// #534: as if the statement had gone out the given days before (its dates and the Dokument of its sending)
		async sentDaysAgo(tenantTitle: string, year: number, days: number) {
			e2eScript('e2e-sent-days-ago', [ids.get(`Abrechnung ${tenantTitle} ${year}`)!, String(days)]);
		},

		async invoiceWithoutKey(supplier: string) {
			e2eScript('e2e-invoice-without-key', [ids.get(`Rechnung ${supplier}`)!]);
		},

		async invoiceKey(supplier: string, keyName: string) {
			const key = (await get('distribution-keys?limit=100')).data.find((k: { nameDE: string }) => k.nameDE === keyName);
			await put(`invoices/${ids.get(`Rechnung ${supplier}`)}`, { distributionKeyId: key.id });
		},

		async invoiceNumber(supplier: string, invoiceNumber: string) {
			await put(`invoices/${ids.get(`Rechnung ${supplier}`)}`, { invoiceNumber });
		},

		// The original file of the supplier's invoice
		async beleg(supplier: string, fileName: string) {
			await this.belegFor(ids.get(`Rechnung ${supplier}`)!, fileName);
		},

		async belegFor(invoiceId: string, fileName: string) {
			const content = Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64');
			await put(`invoices/${invoiceId}/document`, { fileName, content });
		},

		// The KI suggested the category the supplier's invoice has
		async kiSuggestion(supplier: string) {
			const id = ids.get(`Rechnung ${supplier}`);
			const { categoryId } = await get(`invoices/${id}`);
			await put(`invoices/${id}`, { llmCategoryId: categoryId, llmConfidence: '0.9' });
		},

		// translations: e.g. { nameFR: 'Selon le volume' } (#689)
		async distributionKey(title: string, formula: string, translations: object = {}) {
			const name = unique(title);
			const key = await post('distribution-keys', { name, nameDE: name, type: 'custom', formula, ...translations });
			ids.set(title, key.id);
			extras.push(`distribution-keys/${key.id}`);
		},

		// #1328: a custom key's formula changed afterwards
		async keyFormula(title: string, formula: string) {
			await put(`distribution-keys/${ids.get(title)}`, { formula });
		},

		async invoiceByKey(buildingTitle: string, keyTitle: string, date = '2026-03-31') {
			ids.set(`Rechnung ${keyTitle} ${date}`, await invoice(buildingTitle, { distributionKeyId: ids.get(keyTitle) }, 'Hauswart Q1', '900.00', date));
		},

		// A local account with e-mail and password (#576); several scenarios hold one each, so each has its own address
		async localAccount() {
			const token = randomUUID().replaceAll('-', '').slice(0, 12);
			const email = `konto-${token}@dwello.test`;
			const password = `Passwort-${randomUUID()}`;
			await withLock('local-accounts', () => put('local-accounts', { email, password })); // not while a scenario needs none (#657)
			names.set('E-Mail Konto', email);
			names.set('Passwort Konto', password);
			extras.push(`local-accounts/${encodeURIComponent(email)}`);
		},

		// #657: no local account, so the sign-in page offers only the providers: waits until the parallel scenarios removed
		// theirs and holds new ones back until this scenario ends
		async noLocalAccount() {
			const release = await holdLock('local-accounts');
			restores.push(async () => release());
			while ((await get('auth/password')).available) await new Promise((resolve) => setTimeout(resolve, 200));
		},

		// A Zugangsschlüssel für KI-Programme (#817); the key itself is shown once, so the seed keeps it
		async accessKey(title: string) {
			const created = await post('access-keys', { name: unique(title) });
			names.set(`Zugangsschlüssel ${title}`, created.key);
		},

		// #746: the Protokoll entry of the key «title» from 2001, with `newer` entries after it
		async oldAuditEntries(title: string, newer: number) {
			const name = unique(title);
			e2eScript('e2e-old-audit-entries', ['add', name, String(newer)]);
			restores.push(async () => e2eScript('e2e-old-audit-entries', ['remove', name]));
		},

		// #1527: a user the signed-in Administrator added, with its Einladungslink; `password`: set through the link,
		// `deactivated`: by the Administrator. Afterwards deactivated and removed with its Konto mit Passwort (#1533)
		async user(role: 'administrator' | 'manager' | 'viewer', { password = false, deactivated = false } = {}) {
			// no German word in it: the language check reads the address on the page (#1527)
			const email = `user-${randomUUID().replaceAll('-', '').slice(0, 12)}@dwello.test`;
			const { id, invitation } = await post('users', { email, role });
			names.set('E-Mail Benutzer', email);
			names.set('Einladungslink Benutzer', invitation);
			ids.set('Benutzer', id);
			this.addedUser(email);
			if (password) await this.userPassword();
			if (deactivated) await this.deactivateUser();
		},
		/** A user the scenario added on the page, removed afterwards like a seeded one */
		addedUser(email: string) {
			restores.push(async () => {
				const user = (await get('users')).data.find((one: { email: string }) => one.email === email);
				if (!user) return; // removed on the page
				await api.patch(`users/${user.id}`, { active: false });
				await remove(`users/${user.id}`);
			});
		},
		/** The password the user set through the Einladungslink (a Konto mit Passwort: not while a scenario needs none) */
		async userPassword() {
			const password = `Passwort-${randomUUID()}`;
			names.set('Passwort Benutzer', password);
			await withLock('local-accounts', () => post(`invitations/${names.get('Einladungslink Benutzer')}`, { password }));
		},
		/** #1529: the empty instance's Protokoll without entries: the signed-in user's first request there enters them as a
		 * user, with an entry of its own */
		async emptyInstanceAuditLog() {
			const empty = api.at(EMPTY_INSTANCE_API);
			for (const entry of (await empty.get('audit-log')).data) await empty.remove(`audit-log/${entry.id}`);
		},
		/** #1529: the added user (`user`) changes whether the category counts as allocable, with their own session */
		async categoryAllowanceByUser(title: string, isAllowedUtilityCost: boolean) {
			const asUser = api.as(await sessionToken('1h', names.get('E-Mail Benutzer')));
			await asUser.put(`categories/${ids.get(title)}`, { isAllowedUtilityCost });
		},
		/** #1685: another active Administrator, removed afterwards; their session, to create what they create */
		async otherAdministrator() {
			const email = `admin-${randomUUID().replaceAll('-', '').slice(0, 12)}@dwello.test`;
			const { id } = await post('users', { email, role: 'administrator' });
			ids.set('Administrator', id);
			this.addedUser(email);
			return api.as(await sessionToken('1h', email));
		},
		/** #1685: a user that another Administrator added, with its Einladungslink */
		async userByOtherAdministrator(role: 'administrator' | 'manager' | 'viewer') {
			const asAdministrator = await this.otherAdministrator();
			const email = `user-${randomUUID().replaceAll('-', '').slice(0, 12)}@dwello.test`;
			const { id, invitation } = await asAdministrator.post('users', { email, role });
			names.set('E-Mail Benutzer', email);
			names.set('Einladungslink Benutzer', invitation);
			ids.set('Benutzer', id);
			this.addedUser(email);
		},
		/** #1685: a Zugangsschlüssel that another Administrator created */
		async accessKeyByOtherAdministrator(title: string) {
			const created = await (await this.otherAdministrator()).post('access-keys', { name: unique(title) });
			names.set(`Zugangsschlüssel ${title}`, created.key);
		},
		async otherAdministratorAsManager() {
			await api.patch(`users/${ids.get('Administrator')}`, { role: 'manager' });
		},
		async deactivateOtherAdministrator() {
			if (!ids.has('Administrator')) await this.otherAdministrator();
			await api.patch(`users/${ids.get('Administrator')}`, { active: false });
		},
		async deactivateUser() {
			await api.patch(`users/${ids.get('Benutzer')}`, { active: false });
		},
		async reactivateUser() {
			await api.patch(`users/${ids.get('Benutzer')}`, { active: true });
		},
		/** #1527: the scenario sets a password on the page: no scenario without a Konto mit Passwort runs meanwhile (#657) */
		async holdLocalAccounts() {
			const release = await holdLock('local-accounts');
			restores.push(async () => release());
		},
		/** #1527 (fresh installation): every other active Administrator deactivated, so the signed-in one is the last */
		async onlyAdministrator(self = 'verwalter@example.com') {
			await get('users/me'); // the signed-in Liegenschaftsverwalter's row exists from the first request on
			const others = (await get('users')).data.filter(
				(user: { email: string; role: string; active: boolean }) => user.role === 'administrator' && user.active && user.email !== self
			);
			for (const user of others) await api.patch(`users/${user.id}`, { active: false });
			restores.push(async () => {
				for (const user of others) await api.patch(`users/${user.id}`, { active: true });
			});
		},

		async cleanUp() {
			for (const restore of restores) await restore();
			// keys created through the UI carry a scenario name as well
			for (const key of tokens.length ? (await get('access-keys')).data : [])
				if (tokens.some((token) => key.name.includes(token))) await remove(`access-keys/${key.id}`);
			purgeStatements(tokens);
			for (const token of tokens) await removeTenants(token);
			for (const path of extras) await remove(path);
			// Heating profiles created through the UI carry a scenario name as well
			for (const token of tokens) await removeHeatingProfiles(token);
			for (const token of tokens) await removeCategories(token);
			for (const token of tokens) await removeDistributionKeys(token);
			for (const token of tokens) await removeBuildings(token);
		}
	};
}

export type TestData = ReturnType<typeof testData>;
