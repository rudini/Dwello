/**
 * The backend answers with every field the frontend reads (tests/contracts, real PostgreSQL database):
 * the frontend unit tests use these samples as backend answers, so they cannot drift from the real API.
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import * as jose from 'jose';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { tmpdir } from 'os';
import { join } from 'path';
import { generateCode, recipientOf } from '../services/backup-crypto';
import { llmConfig } from '../config/llm';
import { db } from '../db/connection';
import { apartments, auditLog, backupCodes, buildings, categories, configuration, documents, fuelStocks, heatingProfiles, invoiceDocuments, invoices, tenants, utilityStatementLineItems, utilityStatements, contractAdvancePayments, rentalContracts, localAccounts, users } from '../db/schema';
import { createApartment, deleteApartment } from '../services/apartment.service';
import { deleteConfig, getConfig, setConfig } from '../services/config.service';
import { createContract, deleteContract } from '../services/contract.service';
import { loadModel } from '../services/ki-model.service';
import { resetSetupAttempts } from '../services/setup.service';
import { generateStatement } from '../services/statement-generation.service';
import { recordStatementCorrection } from '../services/audit-log.service';
import { createTenant, deleteTenant } from '../services/tenant.service';
import { app } from '../app';
import { daysAfter, swissToday } from '../services/today';
import { callApi, callApiAs, sendJson } from './helpers/auth';
import { openAiCompatible } from './helpers/llm';
import { apiRecords, idOf, insertInvoice, invoicedBuilding } from './helpers/records';
import { createRental } from './helpers/rental';
import { statementQRReference } from '../services/qr-bill.service';
import { setDeposit } from '../services/deposit.service';

const contracts = join(import.meta.dir, '..', '..', '..', 'tests', 'contracts');
const sample = (name: string) => Bun.file(join(contracts, `${name}.json`)).json();

// the sample without `offsetWith`, which only a berichtigte Abrechnung of a Saldo carried over has (#448, checked below)
const statementSample = async () => {
	const { offsetWith: _offsetWith, ...rest } = await sample('statement');
	return rest;
};

const kind = (value: unknown) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Paths of the sample's fields that the real answer lacks or delivers with another JSON type (null allowed) */
function drift(expected: unknown, actual: unknown, path = ''): string[] {
	if (expected === null || actual === null) return [];
	if (kind(expected) !== kind(actual)) return [`${path || '.'}: ${kind(expected)} erwartet, ${kind(actual)} geliefert`];
	if (Array.isArray(expected)) {
		if (expected.length === 0) return [];
		if ((actual as unknown[]).length === 0) return [`${path}[]: leer geliefert`];
		return drift(expected[0], (actual as unknown[])[0], `${path}[0]`);
	}
	if (kind(expected) !== 'object') return [];
	return Object.entries(expected as Record<string, unknown>).flatMap(([key, value]) =>
		key in (actual as object)
			? drift(value, (actual as Record<string, unknown>)[key], `${path}.${key}`)
			: [`${path}.${key}: fehlt`]
	);
}

const token = crypto.randomUUID();
let rental: Awaited<ReturnType<typeof createRental>>;
let statementId: string;
const period = { periodStart: '2024-01-01', periodEnd: '2024-12-31' };

beforeAll(async () => {
	rental = await createRental(token, { startDate: '2024-01-01', monthlyAdvancePayment: '150' });
	await insertInvoice(rental.building, { amount: '1000.00', invoiceDate: '2024-03-31' });
	// A year later 50 % more: the check for missing invoices reports a deviation with its percentage
	await insertInvoice(rental.building, { amount: '1500.00', invoiceDate: '2025-06-30' });
	// Without a Leistungszeitraum, dated shortly after 2025: the check names it as a late invoice
	await insertInvoice(rental.building, { billingEntityName: 'Kaminfeger Keller', amount: '290.00', invoiceDate: '2026-01-20' });
	// Optional fields filled, so the contract checks their JSON type too (null is not checked)
	await db
		.update(buildings)
		.set({ latitude: '47.3769', longitude: '8.5417', yearBuilt: 1965, buildingType: 'residential' })
		.where(eq(buildings.id, rental.building));
	await db
		.update(tenants)
		.set({ email: 'anna.keller@example.ch', phone: '+41 44 123 45 67', address: 'Seestrasse 12', postalCode: '8002', city: 'Zürich' })
		.where(eq(tenants.id, rental.tenant));
	for (const { id } of await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.buildingId, rental.building)))
		await db
			.insert(invoiceDocuments)
			.values({ invoiceId: id, fileName: 'beleg.pdf', mimeType: 'application/pdf', content: 'JVBERi0=', deductedAmount: '1000.00', nonAllocableItems: true });
	await db
		.update(invoices)
		.set({ llmCategoryId: sql`${invoices.categoryId}`, llmConfidence: '0.86', manualOverrideReason: 'Vertrag geprüft' })
		.where(eq(invoices.buildingId, rental.building));
	// a heating profile of the master data: the statement names it (A-10)
	const [profile] = await db.select({ id: heatingProfiles.id }).from(heatingProfiles).limit(1);
	const response = await sendJson('POST', '/api/v1/statements/generate', {
		...period,
		contractId: rental.contract,
		buildingId: rental.building,
		managementFeePercent: 3,
		heatingProfileId: profile.id
	});
	statementId = ((await response.json()) as { id: string }).id;
	// heating invoices of 2025 with and without a Leistungszeitraum: the check names the one without (#339)
	const [heating] = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, 'Heating'));
	await insertInvoice(rental.building, { categoryId: heating.id, billingEntityName: 'Fernwärme AG', amount: '1520.00', invoiceDate: '2025-03-31' });
	await insertInvoice(rental.building, { categoryId: heating.id, amount: '1410.00', invoiceDate: '2025-12-31', servicePeriodStart: '2025-10-01', servicePeriodEnd: '2025-12-31' });
});

afterAll(async () => {
	// sent and paid at the end of the file: no longer a draft the API deletes
	await db.delete(utilityStatements).where(eq(utilityStatements.contractId, rental.contract));
	await db.delete(invoices).where(eq(invoices.buildingId, rental.building));
	await rental.remove();
});

describe('API-Verträge des Frontends', () => {
	// #718: the Sicherung as /health and «Sicherung einrichten» report it
	it('GET /health und /backup liefern die Felder von health-backup-setup.json, health-backup-stale.json, backup-setup.json, backup-code-mismatch.json, backup-new-code.json und backup-sign-in-again.json', async () => {
		process.env.BACKUP_DIR = tmpdir();
		try {
			const health = async () => (await app.handle(new Request('http://localhost/health'))).json();
			expect(drift(await sample('health-backup-setup'), await health())).toEqual([]);
			expect(drift(await sample('backup-setup'), await (await callApi('/api/v1/backup')).json())).toEqual([]);
			expect(drift(await sample('backup-code-mismatch'), await (await sendJson('POST', '/api/v1/backup/confirm', { code: 'falsch' })).json())).toEqual([]);
			const { publicKey, salt } = await recipientOf(generateCode());
			await db.insert(backupCodes).values({ publicKey: publicKey.toString('base64'), salt: salt.toString('base64'), confirmedAt: new Date(Date.now() - 2 * 24 * 3600_000) });
			expect(drift(await sample('health-backup-stale'), await health())).toEqual([]);
			// #718, part 3: a new code (a session of the last minutes) and the refusals of its request
			expect(drift(await sample('backup-new-code'), await (await sendJson('POST', '/api/v1/backup/new-code', {})).json())).toEqual([]);
			expect(drift(await sample('backup-new-code'), await (await callApi('/api/v1/backup')).json())).toEqual([]);
			const stale = await new jose.SignJWT({ email: 'verwalter@example.com', name: 'Verwalter', provider: 'google', auth_time: 0 })
				.setProtectedHeader({ alg: 'HS256' })
				.setSubject('manager')
				.setIssuer('dwello')
				.setAudience('dwello-app')
				.setIssuedAt()
				.setExpirationTime('1h')
				.sign(new TextEncoder().encode(process.env.JWT_SECRET || 'development-secret-key-change-in-production'));
			const again = await app.handle(
				new Request('http://localhost/api/v1/backup/new-code', {
					method: 'POST',
					headers: { authorization: `Bearer ${stale}`, 'content-type': 'application/json' },
					body: '{}'
				})
			);
			expect(drift(await sample('backup-sign-in-again'), await again.json())).toEqual([]);
		} finally {
			delete process.env.BACKUP_DIR;
			await db.delete(backupCodes);
		}
	});

	it('GET /statements/:id liefert die Felder von statement.json', async () => {
		const actual = await (await callApi(`/api/v1/statements/${statementId}`)).json();
		expect(drift(await statementSample(), actual)).toEqual([]);
	});

	// #448 (Code-Review 448-2 C-9): ein Übertrag (`carriedFrom`) und ein Eintrag «Bereits verrechnet» (`offsetWith`)
	it('GET /statements/:id liefert Übertrag und «Bereits verrechnet» in der Form von statement.json', async () => {
		const chain = await createRental(crypto.randomUUID(), { startDate: '2020-01-01', monthlyAdvancePayment: '0', managementFeeAgreed: false });
		const generate = async (year: number) =>
			((await (
				await sendJson('POST', '/api/v1/statements/generate', {
					contractId: chain.contract,
					buildingId: chain.building,
					periodStart: `${year}-01-01`,
					periodEnd: `${year}-12-31`
				})
			).json()) as { id: string }).id;
		const send = async (id: string, balance: string) => {
			await db.update(utilityStatements).set({ balance }).where(eq(utilityStatements.id, id));
			await sendJson('PUT', `/api/v1/statements/${id}/status`, { status: 'sent' });
		};
		try {
			const first = await generate(2023);
			await send(first, '3.00'); // «Erledigt», carried over
			const next = await generate(2024);
			await send(next, '53.00');
			await callApi(`/api/v1/statements/${first}/replace`, { method: 'POST' });
			const corrected = ((await (await callApi(`/api/v1/statements/${first}/correction`, { method: 'POST' })).json()) as { id: string }).id;
			const read = async (id: string) => (await callApi(`/api/v1/statements/${id}`)).json() as Promise<{ carriedFrom: unknown; offsetWith: unknown[] }>;
			const [carrying, offsetting] = [await read(next), await read(corrected)];

			expect(carrying.carriedFrom).not.toBeNull();
			expect(offsetting.offsetWith).toHaveLength(1);
			const { carriedFrom, offsetWith } = await sample('statement');
			expect(drift({ carriedFrom }, carrying)).toEqual([]);
			expect(drift({ offsetWith }, offsetting)).toEqual([]);
		} finally {
			await db.update(utilityStatements).set({ carriedFromId: null }).where(eq(utilityStatements.contractId, chain.contract));
			await db.delete(utilityStatements).where(eq(utilityStatements.contractId, chain.contract));
			await chain.remove();
		}
	});

	// an invoice of the period recorded after the statement: the statement names it as changed since (#96)
	it('GET /statements/:id/changed-invoices liefert die Felder von statement-changed-invoices.json', async () => {
		await insertInvoice(rental.building, { amount: '80.00', invoiceDate: '2024-11-30', description: `Nachzügler ${token}` });
		try {
			const actual = await (await callApi(`/api/v1/statements/${statementId}/changed-invoices`)).json();
			expect(drift(await sample('statement-changed-invoices'), actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(eq(invoices.description, `Nachzügler ${token}`));
		}
	});

	// #1403: a sent statement an invoice recorded after it makes due for correcting, with what correcting would claim
	it('GET /statements/:id/changed-invoices liefert die Felder von statement-changed-invoices-due.json', async () => {
		await db.update(utilityStatements).set({ status: 'sent' }).where(eq(utilityStatements.id, statementId));
		await insertInvoice(rental.building, { amount: '80.00', invoiceDate: '2024-11-30', description: `Nachzügler ${token}` });
		try {
			const actual = await (await callApi(`/api/v1/statements/${statementId}/changed-invoices`)).json();
			expect(drift(await sample('statement-changed-invoices-due'), actual)).toEqual([]);
			expect(actual).toMatchObject({ correctionDue: true, recalculated: { open: expect.any(String) } }); // drift skips a null
		} finally {
			await db.delete(invoices).where(eq(invoices.description, `Nachzügler ${token}`));
			await db.update(utilityStatements).set({ status: 'draft' }).where(eq(utilityStatements.id, statementId));
		}
	});

	// #1309: a key of its invoices that cannot be calculated for the building, with those invoices
	it('GET /statements/:id/changed-invoices liefert die Felder von statement-changed-invoices-key.json', async () => {
		const key = await idOf(await sendJson('POST', '/api/v1/distribution-keys', { name: `Halbe Zimmer ${crypto.randomUUID()}`, formula: '1 / (({rooms} - 3.5) * ({rooms} - 3.5))' }));
		await insertInvoice(rental.building, { distributionKeyId: key, billingEntityName: 'Garten AG', amount: '600.00', invoiceDate: '2024-05-31' });
		try {
			const actual = await (await callApi(`/api/v1/statements/${statementId}/changed-invoices`)).json();
			expect(drift(await sample('statement-changed-invoices-key'), actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(and(eq(invoices.buildingId, rental.building), eq(invoices.billingEntityName, 'Garten AG')));
			await sendJson('DELETE', `/api/v1/distribution-keys/${key}`, {});
		}
	});

	// #454: the statements no longer current, for the Übersicht (a draft with an invoice recorded after it)
	it('GET /statements/outdated liefert die Felder von statements-outdated.json', async () => {
		await insertInvoice(rental.building, { amount: '80.00', invoiceDate: '2024-11-30', description: `Nachzügler ${token}` });
		try {
			const { statements } = (await (await callApi('/api/v1/statements/outdated')).json()) as { statements: { id: string }[] };
			const actual = { statements: statements.filter((one) => one.id === statementId) };
			expect(drift(await sample('statements-outdated'), actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(eq(invoices.description, `Nachzügler ${token}`));
		}
	});

	it('GET /statements/counts liefert die Felder von statement-counts.json', async () => {
		const actual = await (await callApi('/api/v1/statements/counts')).json();
		expect(drift(await sample('statement-counts'), actual)).toEqual([]);
	});

	// #1410: an invoice of 2014 is past its Aufbewahrungsfrist
	it('GET /invoices/retention liefert die Felder von invoice-retention.json', async () => {
		const [expired] = await db
			.insert(invoices)
			.values({ buildingId: rental.building, billingEntityName: 'Alt AG', description: 'Hauswart 2014', amount: '100.00', invoiceDate: '2014-03-31', isValidUtilityCost: false })
			.returning();
		try {
			const actual = await (await callApi('/api/v1/invoices/retention')).json();
			expect(drift(await sample('invoice-retention'), actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(eq(invoices.id, expired.id));
		}
	});

	it('GET /invoices/:id/statements liefert die Felder von invoice-statements.json', async () => {
		const [billed] = await db.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.buildingId, rental.building), eq(invoices.invoiceDate, '2024-03-31')));
		const actual = await (await callApi(`/api/v1/invoices/${billed.id}/statements`)).json();
		expect(drift(await sample('invoice-statements'), actual)).toEqual([]);
	});

	// H-28 (#717): the building form refused, every failed check with its field; nothing is created
	it('POST /buildings liefert bei ungültigen Feldern die Felder von building-fields-refused.json', async () => {
		const response = await sendJson('POST', '/api/v1/buildings', {
			name: `Feldtest ${token}`,
			address: 'Lindenweg 1',
			postalCode: '84',
			city: '',
			canton: 'ZH',
			apartments: [{ number: '101', floor: '', area: '0', rooms: '3' }]
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('building-fields-refused'), await response.json())).toEqual([]);
	});

	// #1201: a text longer than its column refused at its field; nothing is created
	it('POST /heating-profiles liefert bei einem zu langen Text die Felder von heating-profile-text-too-long.json', async () => {
		const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
		const response = await sendJson('POST', '/api/v1/heating-profiles', {
			name: `Längentest ${token}`,
			nameFR: 'A'.repeat(101),
			...Object.fromEntries(months.map((month, i) => [`${month}Pct`, i < 4 ? 25 : 0]))
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('heating-profile-text-too-long'), await response.json())).toEqual([]);
	});

	// #1306: the KI's check refuses a name longer than its column at its field, without asking the KI
	it('POST /categories/propose liefert bei einem zu langen Namen die Felder von category-proposal-text-too-long.json', async () => {
		const response = await sendJson('POST', '/api/v1/categories/propose', { name: 'A'.repeat(101) });
		expect(response.status).toBe(400);
		expect(drift(await sample('category-proposal-text-too-long'), await response.json())).toEqual([]);
	});

	// #1201: an edit sends only the German name, refused as `nameDE`; nothing is changed
	it('PUT /categories liefert bei einem zu langen deutschen Namen die Felder von category-text-too-long.json', async () => {
		const categories = apiRecords('categories');
		try {
			const id = await idOf(await categories.create({ name: `Längentest ${token}`, isAllowedUtilityCost: true }));
			const response = await categories.send('PUT', `/${id}`, { nameDE: 'A'.repeat(101) });
			expect(response.status).toBe(400);
			expect(drift(await sample('category-text-too-long'), await response.json())).toEqual([]);
		} finally {
			await categories.removeAll();
		}
	});

	// H-28 (#717): the tenant form refused, every failed check with its field; nothing is created
	it('POST /tenants liefert bei ungültigen Feldern die Felder von tenant-fields-refused.json', async () => {
		const response = await sendJson('POST', '/api/v1/tenants', { firstName: '', lastName: `Feldtest ${token}`, email: 'anna@', postalCode: '84' });
		expect(response.status).toBe(400);
		expect(drift(await sample('tenant-fields-refused'), await response.json())).toEqual([]);
	});

	// H-28 (#717): the settings form refused, every failed check with its field; nothing is saved
	it('PUT /config liefert bei ungültigen Feldern die Felder von config-fields-refused.json', async () => {
		const response = await sendJson('PUT', '/api/v1/config', { company_postal_code: '84', iban: 'DE89 3704 0044 0532 0130 00', management_fee_pct: '11' });
		expect(response.status).toBe(400);
		expect(drift(await sample('config-fields-refused'), await response.json())).toEqual([]);
	});

	// #450, H-28: an IBAN without the Firmenadresse the form empties, the fields it misses named
	it('PUT /config liefert ohne Firmenadresse die Felder von config-iban-address-missing.json', async () => {
		const response = await sendJson('PUT', '/api/v1/config', { company_name: '', company_city: '', iban: 'CH93 0076 2011 6238 5295 7' });
		expect(response.status).toBe(400);
		expect(drift(await sample('config-iban-address-missing'), await response.json())).toEqual([]);
	});

	// #1166: a separate Kontoinhaber without name and town, the fields it misses named
	it('PUT /config liefert ohne Name und Ort des Kontoinhabers die Felder von config-account-holder-missing.json', async () => {
		const response = await sendJson('PUT', '/api/v1/config', {
			iban: 'CH93 0076 2011 6238 5295 7',
			account_holder_separate: 'true',
			account_holder_postal_code: '6003'
		});
		await deleteConfig('account_holder_postal_code');
		expect(response.status).toBe(400);
		expect(drift(await sample('config-account-holder-missing'), await response.json())).toEqual([]);
	});

	// H-28 (#717): the Tankbestand form refused, each check with its field; a day already taken with its code
	it('POST /buildings/:id/fuel-stocks liefert die Felder von fuel-stock-fields-refused.json und fuel-stock-date-taken.json', async () => {
		const [heating] = await db.select().from(categories).where(eq(categories.name, 'Heating'));
		const record = (readingDate: string, amount: string) =>
			sendJson('POST', `/api/v1/buildings/${rental.building}/fuel-stocks`, { readingDate, amount, categoryId: heating.id });
		const refused = await record('', 'viel');
		const first = (await (await record('2030-12-31', '10.00')).json()) as { id: string };
		const taken = await record('2030-12-31', '20.00');
		await sendJson('DELETE', `/api/v1/buildings/${rental.building}/fuel-stocks/${first.id}`);

		expect(drift(await sample('fuel-stock-fields-refused'), await refused.json())).toEqual([]);
		expect(drift(await sample('fuel-stock-date-taken'), await taken.json())).toEqual([]);
	});

	it('GET /contracts?buildingId liefert die Felder von building-contracts.json', async () => {
		const actual = await (await callApi(`/api/v1/contracts?buildingId=${rental.building}&limit=1000`)).json();
		expect(drift(await sample('building-contracts'), actual)).toEqual([]);
	});

	// A-10, H-28: a link to the statement's building and period takes its Heizprofil and rate
	it('GET /statements/run-defaults liefert die Felder von statement-run-defaults.json', async () => {
		const actual = await (
			await callApi(`/api/v1/statements/run-defaults?buildingId=${rental.building}&periodStart=${period.periodStart}&periodEnd=${period.periodEnd}`)
		).json();
		expect(drift(await sample('statement-run-defaults'), actual)).toEqual([]);
	});

	// H-28 (#5): the contract has its statement of 2024; 2025 has ended without one
	it('GET /contracts/:id/missing-statements liefert die Felder von contract-missing-statements.json', async () => {
		const actual = await (await callApi(`/api/v1/contracts/${rental.contract}/missing-statements`)).json();
		expect(drift(await sample('contract-missing-statements'), actual)).toEqual([]);
	});

	// #1457: the Sicherung before the update fails (a confirmed code whose key cannot encrypt)
	it('POST /update mit fehlgeschlagener Sicherung liefert die Felder von update-backup-refused.json', async () => {
		const updater = Bun.serve({ port: 0, fetch: () => Response.json({ state: 'idle' }) });
		process.env.BACKUP_DIR = tmpdir();
		process.env.UPDATER_URL = `http://localhost:${updater.port}`;
		try {
			await db.insert(backupCodes).values({ publicKey: '', salt: '', confirmedAt: new Date() });
			const response = await sendJson('POST', '/api/v1/update');
			expect(response.status).toBe(409);
			expect(drift(await sample('update-backup-refused'), await response.json())).toEqual([]);
		} finally {
			delete process.env.BACKUP_DIR;
			delete process.env.UPDATER_URL;
			await db.delete(backupCodes);
			await db.execute(sql`DELETE FROM backup_runs`);
			updater.stop(true);
		}
	});

	// #1453: public, read by the privacy statement (fallback review of #1455)
	it('GET /update/checks liefert die Felder von update-checks.json', async () => {
		const actual = await (await callApi('/api/v1/update/checks')).json();
		expect(drift(await sample('update-checks'), actual)).toEqual([]);
	});

	// #1453: the newest version, read by the layout's notice
	it('GET /update liefert die Felder von update.json', async () => {
		const actual = await (await callApi('/api/v1/update')).json();
		expect(drift(await sample('update'), actual)).toEqual([]);
	});

	it('GET /contracts/missing-statements liefert die Felder von contracts-missing-statements.json', async () => {
		const byContract = (await (await callApi('/api/v1/contracts/missing-statements')).json()) as Record<string, unknown>;
		expect(drift(await sample('contracts-missing-statements'), { c1: byContract[rental.contract] })).toEqual([]);
	});

	// H-28 (#16): the statement of the period with another Heizprofil and another rate than the run's
	it('GET /statements/run-differences liefert die Felder von statement-run-differences.json', async () => {
		const [made] = await db.select({ profile: utilityStatements.heatingProfileId }).from(utilityStatements).where(eq(utilityStatements.id, statementId));
		const [other] = await db.select({ id: heatingProfiles.id }).from(heatingProfiles).where(ne(heatingProfiles.id, made.profile!)).limit(1);
		const actual = await (
			await callApi(
				`/api/v1/statements/run-differences?buildingId=${rental.building}&periodStart=${period.periodStart}&periodEnd=${period.periodEnd}&heatingProfileId=${other.id}&managementFeePercent=4.5`
			)
		).json();
		expect(drift(await sample('statement-run-differences'), actual)).toEqual([]);
	});

	// #1126: the 2024 statement is a draft; an invoice recorded after it makes it not up to date
	it('GET /reports/reconciliation, /reports/reconciliations und /statements/run-reconciliation liefern die Felder von report-reconciliation.json, report-periods.json und statement-run-reconciliation.json', async () => {
		const query = `buildingId=${rental.building}&periodStart=${period.periodStart}&periodEnd=${period.periodEnd}`;
		await insertInvoice(rental.building, { description: `Spät ${token}`, amount: '120.00', invoiceDate: '2024-11-30' });
		// #1138: an apartment without a contract has Leerstand
		// #1464: the rows of a position begin with the Anfangsbestand of its tank; a non-allocable invoice is a row too
		const { categoryId } = (await db.select().from(invoices).where(eq(invoices.description, `Spät ${token}`)))[0];
		await db.insert(fuelStocks).values(['2023-12-31', '2024-12-31'].map((readingDate) => ({ buildingId: rental.building, readingDate, amount: '100.00', categoryId: categoryId! })));
		await insertInvoice(rental.building, { description: `Spät ${token}`, invoiceDate: '2024-08-20', isValidUtilityCost: false });
		const empty = await createApartment({ buildingId: rental.building, number: '2.04', floor: 2, area: '40', rooms: '1.5' });
		try {
			expect(drift(await sample('report-reconciliation'), await (await callApi(`/api/v1/reports/reconciliation?${query}`)).json())).toEqual([]);
			expect(drift(await sample('report-periods'), await (await callApi('/api/v1/reports/reconciliations')).json())).toEqual([]);
			const run = await (await callApi(`/api/v1/statements/run-reconciliation?${query}&managementFeePercent=3`)).json();
			expect(drift(await sample('statement-run-reconciliation'), run)).toEqual([]);
		} finally {
			await db.delete(invoices).where(eq(invoices.description, `Spät ${token}`));
			await db.delete(fuelStocks).where(eq(fuelStocks.buildingId, rental.building));
			await deleteApartment(empty.id);
		}
	});

	const categoryNamed = async (name: string) => (await db.select().from(categories).where(eq(categories.name, name)))[0].id;
	// #1409: an invoice after the statement of 2024 leaves a share with the landlord; a repair and an investment fill the groups
	it('GET /reports/annual liefert die Felder von report-annual.json', async () => {
		const own = { description: `Jahresbericht ${token}`, invoiceDate: '2024-05-31', isValidUtilityCost: false };
		await insertInvoice(rental.building, { ...own, categoryId: await categoryNamed('Repairs') });
		await insertInvoice(rental.building, { ...own, categoryId: await categoryNamed('Capital Improvements') });
		// recorded after the statement: the landlord bears it in the Kostenabstimmung
		await insertInvoice(rental.building, { description: `Jahresbericht ${token}`, amount: '120.00', invoiceDate: '2024-11-30' });
		try {
			const actual = await (await callApi(`/api/v1/reports/annual?buildingId=${rental.building}&year=2024`)).json();
			expect(drift(await sample('report-annual'), actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(eq(invoices.description, `Jahresbericht ${token}`));
		}
	});

	// H-28: a run of 2025 with a move-in names the heating invoice without Leistungszeitraum beside one with
	it('GET /statements/run-heating liefert die Felder von statement-run-heating.json', async () => {
		const apartment = await createApartment({ buildingId: rental.building, number: '2.03', floor: 2, area: '50', rooms: '2' });
		const tenant = await createTenant({ firstName: 'Lea', lastName: `Graf ${token}` });
		const moving = await createContract({ apartmentId: apartment.id, tenantId: tenant.id, startDate: '2025-05-01', baseRent: '800', monthlyAdvancePayment: '100' });
		const [profile] = await db.select({ id: heatingProfiles.id }).from(heatingProfiles).limit(1);
		try {
			const actual = await (
				await callApi(`/api/v1/statements/run-heating?buildingId=${rental.building}&periodStart=2025-01-01&periodEnd=2025-12-31&heatingProfileId=${profile.id}`)
			).json();
			expect(drift(await sample('statement-run-heating'), actual)).toEqual([]);
		} finally {
			await deleteContract(moving.id, true);
			await deleteTenant(tenant.id);
			await deleteApartment(apartment.id);
		}
	});

	// #508: a sent statement under the old heating rule beside a contract the run bills names the apartment's heating sum
	it('GET /statements/run-heating liefert die Felder von statement-run-heating-sum.json', async () => {
		const may = await createRental(`Summe ${token}`, { startDate: '2025-05-01', monthlyAdvancePayment: '0' });
		const [heating] = await db.select().from(categories).where(eq(categories.name, 'Heating'));
		const [profile] = await db.select({ id: heatingProfiles.id }).from(heatingProfiles).limit(1);
		await insertInvoice(may.building, { categoryId: heating.id, amount: '1000.00', invoiceDate: '2025-06-30' });
		await insertInvoice(may.building, { categoryId: heating.id, amount: '1000.00', invoiceDate: '2025-04-10', description: 'Heizung Q1' });
		const sent = await generateStatement({ contractId: may.contract, buildingId: may.building, periodStart: '2025-01-01', periodEnd: '2025-12-31', heatingProfileId: profile.id, managementFeePercent: 0 });
		await db.update(utilityStatements).set({ status: 'sent' }).where(eq(utilityStatements.id, sent.id));
		await db.update(invoices).set({ servicePeriodStart: '2025-01-01', servicePeriodEnd: '2025-03-31' }).where(and(eq(invoices.buildingId, may.building), eq(invoices.description, 'Heizung Q1')));
		const tenant = await createTenant({ firstName: 'Eva', lastName: `Frei ${token}` });
		const before = await createContract({ apartmentId: may.apartment, tenantId: tenant.id, startDate: '2025-01-01', endDate: '2025-03-31', baseRent: '900', monthlyAdvancePayment: '0' });
		try {
			const actual = await (
				await callApi(`/api/v1/statements/run-heating?buildingId=${may.building}&periodStart=2025-01-01&periodEnd=2025-12-31&heatingProfileId=${profile.id}`)
			).json();
			expect(drift(await sample('statement-run-heating-sum'), actual)).toEqual([]);
		} finally {
			await db.delete(utilityStatements).where(eq(utilityStatements.apartmentId, may.apartment));
			await db.delete(invoices).where(eq(invoices.buildingId, may.building));
			await deleteContract(before.id, true);
			await deleteTenant(tenant.id);
			await may.remove();
		}
	});

	// H-28: the run of the statement's period, its contract billed there and one «Abgerechnet bis» covers
	it('GET /statements/run liefert die Felder von statement-run.json', async () => {
		const apartment = await createApartment({ buildingId: rental.building, number: '2.02', floor: 2, area: '50', rooms: '2' });
		const tenant = await createTenant({ firstName: 'Marc', lastName: `Huber ${token}` });
		const covered = await createContract({ apartmentId: apartment.id, tenantId: tenant.id, startDate: '2020-01-01', billedUntil: '2024-12-31', baseRent: '800', monthlyAdvancePayment: '100' });
		// H-28 (#717): a contract the run bills without an agreed Verwaltungspauschale (#89)
		const other = await createApartment({ buildingId: rental.building, number: '2.04', floor: 2, area: '50', rooms: '2' });
		const unagreed = await createContract({ apartmentId: other.id, tenantId: tenant.id, startDate: '2024-05-01', baseRent: '800', monthlyAdvancePayment: '100', managementFeeAgreed: false });
		try {
			const actual = await (
				await callApi(`/api/v1/statements/run?buildingId=${rental.building}&periodStart=${period.periodStart}&periodEnd=${period.periodEnd}`)
			).json();
			expect(drift(await sample('statement-run'), actual)).toEqual([]);
		} finally {
			await deleteContract(unagreed.id, true);
			await deleteContract(covered.id, true);
			await deleteTenant(tenant.id);
			await deleteApartment(other.id);
			await deleteApartment(apartment.id);
		}
	});

	// The caretaker costs of 2025 against 2024: a finding with all its fields
	it('GET /invoices/completeness/:buildingId liefert die Felder von invoice-completeness.json', async () => {
		// #1221: a key that cannot be calculated for the building's apartments, only for this check
		const key = await idOf(await sendJson('POST', '/api/v1/distribution-keys', { name: `Halbe Zimmer ${crypto.randomUUID()}`, formula: '1 / (({rooms} - 3.5) * ({rooms} - 3.5))' }));
		await insertInvoice(rental.building, { distributionKeyId: key, billingEntityName: 'Garten AG', amount: '600.00', invoiceDate: '2025-05-31' });
		try {
			const actual = await (
				await callApi(`/api/v1/invoices/completeness/${rental.building}?periodStart=2025-01-01&periodEnd=2025-12-31`)
			).json();
			// without a tank here: the next test checks the invoices that do not count as a delivery (#1469)
			expect(drift({ ...(await sample('invoice-completeness')), tankNotDelivery: [] }, actual)).toEqual([]);
		} finally {
			await db.delete(invoices).where(and(eq(invoices.buildingId, rental.building), eq(invoices.billingEntityName, 'Garten AG')));
			await sendJson('DELETE', `/api/v1/distribution-keys/${key}`, {});
		}
	});

	// #1469: an invoice of the tank's category over several days, in a building of its own with a Tankbestand
	it('GET /invoices/completeness/:buildingId nennt die Rechnungen, die nicht als Lieferung zählen, wie invoice-completeness.json', async () => {
		const tank = await createRental(crypto.randomUUID(), { startDate: '2024-01-01', monthlyAdvancePayment: '0' });
		const [heating] = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, 'Heating'));
		await db.insert(fuelStocks).values(['2024-12-31', '2025-12-31'].map((readingDate) => ({ buildingId: tank.building, readingDate, amount: '100.00', categoryId: heating.id })));
		await insertInvoice(tank.building, { categoryId: heating.id, amount: '900.00', invoiceDate: '2025-10-05', servicePeriodStart: '2025-07-01', servicePeriodEnd: '2025-09-30' });
		try {
			const { tankNotDelivery } = (await (await callApi(`/api/v1/invoices/completeness/${tank.building}?periodStart=2025-01-01&periodEnd=2025-12-31`)).json()) as { tankNotDelivery: unknown };
			expect(drift((await sample('invoice-completeness')).tankNotDelivery, tankNotDelivery)).toEqual([]);
		} finally {
			await db.delete(fuelStocks).where(eq(fuelStocks.buildingId, tank.building));
			await db.delete(invoices).where(eq(invoices.buildingId, tank.building));
			await tank.remove();
		}
	});

	it('POST /statements/preview liefert die Felder von statement-preview.json', async () => {
		const actual = await (await sendJson('POST', '/api/v1/statements/preview', { ...period, contractId: rental.contract })).json();
		expect(drift(await sample('statement-preview'), actual)).toEqual([]);
	});

	it('GET /invoices und /invoices/:id liefern die Felder von invoice.json und invoice-list.json', async () => {
		const listed = (await (await callApi(`/api/v1/invoices?buildingId=${rental.building}`)).json()) as { invoices: { id: string }[] };
		const actual = await (await callApi(`/api/v1/invoices/${listed.invoices[0].id}`)).json();
		expect(drift(await sample('invoice'), listed.invoices[0])).toEqual([]);
		expect(drift(await sample('invoice-list'), listed)).toEqual([]);
		expect(drift(await sample('invoice'), actual)).toEqual([]);
	});

	// #454: filtered by an Abrechnungsperiode, each invoice with its part in it
	it('GET /invoices mit Abrechnungsperiode liefert die Felder von invoice-list-period.json', async () => {
		const actual = await (await callApi(`/api/v1/invoices?buildingId=${rental.building}&periodStart=2024-01-01&periodEnd=2024-12-31`)).json();
		expect(drift(await sample('invoice-list-period'), actual)).toEqual([]);
	});

	// #686: the invoices the statement takes, which wizard step 2 counts
	it('GET /invoices/for-statement/:buildingId liefert die Felder von invoices-for-statement.json', async () => {
		const actual = await (await callApi(`/api/v1/invoices/for-statement/${rental.building}?periodStart=2024-01-01&periodEnd=2024-12-31`)).json();
		expect(drift(await sample('invoices-for-statement'), actual)).toEqual([]);
	});

	// #1088: what the form of a new building proposes
	it('GET /buildings/new-defaults liefert die Felder von building-new-defaults.json', async () => {
		const actual = await (await callApi('/api/v1/buildings/new-defaults')).json();
		expect(drift(await sample('building-new-defaults'), actual)).toEqual([]);
	});

	it('GET /buildings/:id liefert die Felder von building.json', async () => {
		const actual = await (await callApi(`/api/v1/buildings/${rental.building}`)).json();
		expect(drift(await sample('building'), actual)).toEqual([]);
	});

	it('GET /buildings/:id/fuel-stocks liefert die Felder von fuel-stocks.json', async () => {
		const [heating] = await db.select().from(categories).where(eq(categories.name, 'Heating'));
		await sendJson('POST', `/api/v1/buildings/${rental.building}/fuel-stocks`, { readingDate: '2024-12-31', amount: '2650.00', categoryId: heating.id });
		const actual = await (await callApi(`/api/v1/buildings/${rental.building}/fuel-stocks`)).json();
		expect(drift(await sample('fuel-stocks'), actual)).toEqual([]);
	});

	// #100: die Heizung mit Tankbestand bleibt Brennstoff
	it('PUT /categories/:id ohne Brennstoff bei Tankbestand liefert die Felder von category-fuel-refused.json', async () => {
		const [heating] = await db.select().from(categories).where(eq(categories.name, 'Heating'));
		await sendJson('POST', `/api/v1/buildings/${rental.building}/fuel-stocks`, { readingDate: '2024-12-31', amount: '2650.00', categoryId: heating.id });
		const response = await sendJson('PUT', `/api/v1/categories/${heating.id}`, { isFuel: false });

		expect(response.status).toBe(400);
		expect(drift(await sample('category-fuel-refused'), await response.json())).toEqual([]);
	});

	// H-28 (#717): the apartment names its current and its next contract
	it('GET /apartments/:id liefert die Felder von apartment.json', async () => {
		// #1301: an earlier Fläche and Zimmeranzahl, so its fields are compared too
		await db.update(apartments).set({ earlierSizes: [{ until: '2025-06-30', area: '70.00', rooms: '3.5' }] }).where(eq(apartments.id, rental.apartment));
		const actual = await (await callApi(`/api/v1/apartments/${rental.apartment}`)).json();
		expect(drift(await sample('apartment'), actual)).toEqual([]);
	});

	// H-28 (#717): the overview's figures, the drafts to send counted here
	it('GET /dashboard liefert die Felder von dashboard.json', async () => {
		// #788: one record of each contract task, so its fields are compared too
		const noticed = await createRental(`${token}-noticed`, { startDate: '2020-04-01', endDate: '2099-03-31', monthlyAdvancePayment: '0' });
		const expired = await createRental(`${token}-expired`, { startDate: '2020-04-01', endDate: '2025-12-31', monthlyAdvancePayment: '0' });
		const former = await createRental(`${token}-former-tenant`, { startDate: '2020-04-01', endDate: '2025-03-31', monthlyAdvancePayment: '0' });
		// #815: a contract ending soon, so a deadline is compared too
		const ending = await createRental(`${token}-ending`, { startDate: '2020-04-01', endDate: daysAfter(swissToday(), 10), monthlyAdvancePayment: '0' });
		try {
			await db.update(rentalContracts).set({ terminated: true }).where(inArray(rentalContracts.id, [noticed.contract, former.contract]));
			// #1519: a Mietzinsdepot of the ended contract, not released
			await setDeposit(former.contract, { amount: '2850.00', bank: null, account: null, paidOn: null, status: 'held', statusOn: null });
			await db.insert(documents).values({ tenantId: former.tenant, type: 'upload', title: 'Ausweis', fileName: 'a.pdf', content: 'JVBERi0=', createdAt: new Date('2024-06-10T09:00:00.000Z') });
			// a draft to the apartment the former tenant left (A-5); the contracts' periods without a statement are missing
			await db.update(tenants).set({ address: 'Testweg 1', postalCode: '8400' }).where(eq(tenants.id, former.tenant));
			await db.insert(utilityStatements).values({ tenantId: former.tenant, apartmentId: former.apartment, contractId: former.contract, statementNumber: `NK-old-address-${Date.now()}`, periodStart: '2024-01-01', periodEnd: '2024-12-31', statementDate: '2025-03-01', rentalDays: 366, rentalStart: '2024-01-01', rentalEnd: '2024-12-31', totalCosts: '0', totalAdvancePayments: '0', balance: '0' });
			// #506: an Übertrag of the last period of a contract that has ended is open
			await db.insert(utilityStatements).values({ tenantId: expired.tenant, apartmentId: expired.apartment, contractId: expired.contract, statementNumber: `NK-open-carry-${Date.now()}`, status: 'settled', periodStart: '2025-01-01', periodEnd: '2025-12-31', statementDate: '2026-03-01', rentalDays: 365, rentalStart: '2025-01-01', rentalEnd: '2025-12-31', totalCosts: '3', totalAdvancePayments: '0', balance: '3' });
			const actual = await (await callApi('/api/v1/dashboard')).json();
			expect(drift(await sample('dashboard'), actual)).toEqual([]);
		} finally {
			await db.delete(documents).where(eq(documents.tenantId, former.tenant));
			await db.delete(utilityStatements).where(inArray(utilityStatements.tenantId, [former.tenant, expired.tenant]));
			for (const created of [noticed, expired, former, ending]) await created.remove();
		}
	});

	// #815: the statement run asks whether the Abrechnungsperiode is still running
	it('GET /statements/check-period liefert die Felder von statement-check-period.json', async () => {
		const actual = await (await callApi('/api/v1/statements/check-period?periodEnd=2099-12-31')).json();
		expect(drift(await sample('statement-check-period'), actual)).toEqual([]);
	});

	// #815: the wizard asks whether a Vertragsbeginn lies in the past
	it('GET /contracts/check-start liefert die Felder von contract-check-start.json', async () => {
		const actual = await (await callApi('/api/v1/contracts/check-start?startDate=2020-01-01')).json();
		expect(drift(await sample('contract-check-start'), actual)).toEqual([]);
	});

	it('GET /contracts/:id liefert die Felder von contract.json', async () => {
		// with a Mietzinsdepot: drift passes over null (Code-Review 1518-1 C-3)
		const deposit = { amount: '2850.00', bank: 'UBS', account: '1', paidOn: '2024-03-15', status: 'released', statusOn: '2025-04-30' };
		expect((await sendJson('PUT', `/api/v1/contracts/${rental.contract}/deposit`, deposit)).status).toBe(200);
		try {
			const actual = await (await callApi(`/api/v1/contracts/${rental.contract}`)).json();
			expect(drift(await sample('contract'), actual)).toEqual([]);
		} finally {
			await sendJson('DELETE', `/api/v1/contracts/${rental.contract}/deposit`);
		}
	});

	// H-28 (#717): a draft named that the change does not touch
	it('PUT /contracts/:id liefert für einen fremden Entwurf die Felder von contract-draft-not-affected.json', async () => {
		const other = await createRental(`${token}-draft`, { startDate: '2023-01-01', monthlyAdvancePayment: '0' });
		try {
			const response = await sendJson('PUT', `/api/v1/contracts/${other.contract}`, { endDate: null, deleteDraft: statementId });
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-draft-not-affected'), await response.json())).toEqual([]);
		} finally {
			await other.remove();
		}
	});

	// #788 part 1: the backend alone decides that a started contract needs the confirmation (#116)
	it('DELETE /contracts/:id eines begonnenen Mietvertrags ohne Bestätigung liefert die Felder von contract-delete-started.json', async () => {
		const started = await createRental(`${token}-delete`, { startDate: '2023-01-01', monthlyAdvancePayment: '0' });
		try {
			const response = await callApi(`/api/v1/contracts/${started.contract}`, { method: 'DELETE' });
			expect(response.status).toBe(409);
			expect(drift(await sample('contract-delete-started'), await response.json())).toEqual([]);
		} finally {
			await started.remove();
		}
	});

	// #1257: an apartment with a rental contract, an ended one included, stays
	it('DELETE /apartments/:id einer Wohnung mit Mietvertrag liefert die Felder von apartment-delete-refused.json', async () => {
		const rented = await createRental(`${token}-apartment-delete`, { startDate: '2019-01-01', endDate: '2024-03-31', monthlyAdvancePayment: '0' });
		try {
			const response = await callApi(`/api/v1/apartments/${rented.apartment}`, { method: 'DELETE' });
			expect(response.status).toBe(409);
			expect(drift(await sample('apartment-delete-refused'), await response.json())).toEqual([]);
		} finally {
			await rented.remove();
		}
	});

	// #1284: «Aufgehoben ab» while a contract still runs on that day
	it('PUT /apartments/:id mit «Aufgehoben ab» während eines Mietvertrags liefert die Felder von apartment-contract-runs.json', async () => {
		const rented = await createRental(`${token}-apartment-discontinued`, { startDate: '2019-01-01', monthlyAdvancePayment: '0' });
		try {
			const response = await sendJson('PUT', `/api/v1/apartments/${rented.apartment}`, { discontinuedFrom: '2025-07-01' });
			expect(response.status).toBe(409);
			expect(drift(await sample('apartment-contract-runs'), await response.json())).toEqual([]);
		} finally {
			await rented.remove();
		}
	});

	// #1301: new Fläche and Zimmeranzahl from a day not after the last change
	it('PUT /apartments/:id mit neuen Werten vor der letzten Änderung liefert die Felder von apartment-size-from-too-early.json', async () => {
		const rented = await createRental(`${token}-apartment-size`, { startDate: '2019-01-01', monthlyAdvancePayment: '0' });
		try {
			await db.update(apartments).set({ earlierSizes: [{ until: '2025-06-30', area: '70.00', rooms: '3.5' }] }).where(eq(apartments.id, rented.apartment));
			const response = await sendJson('PUT', `/api/v1/apartments/${rented.apartment}`, { area: '150', rooms: '6', sizeFrom: '2025-03-01' });
			expect(response.status).toBe(409);
			expect(drift(await sample('apartment-size-from-too-early'), await response.json())).toEqual([]);
		} finally {
			await rented.remove();
		}
	});

	// #1284 (Code-Review 1284-2 C-1): a contract of an apartment that no longer exists from a day ends before it
	it('PUT /contracts/:id mit einem Vertragsende nach «Aufgehoben ab» liefert die Felder von contract-apartment-discontinued.json', async () => {
		const rented = await createRental(`${token}-contract-discontinued`, { startDate: '2020-01-01', endDate: '2099-03-31', monthlyAdvancePayment: '0' });
		try {
			await db.update(apartments).set({ discontinuedFrom: '2099-07-01' }).where(eq(apartments.id, rented.apartment));
			const response = await sendJson('PUT', `/api/v1/contracts/${rented.contract}`, { endDate: '2099-12-31' });
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-apartment-discontinued'), await response.json())).toEqual([]);
		} finally {
			await rented.remove();
		}
	});

	// #788 part 2: the uploads of a former tenant, decided in the backend (#178)
	it('GET /tenants/:id/former-documents liefert die Felder von tenant-former-documents.json', async () => {
		const ended = await createRental(`${token}-former`, { startDate: '2024-04-01', endDate: '2025-03-31', monthlyAdvancePayment: '0' });
		try {
			await db.update(rentalContracts).set({ terminated: true }).where(eq(rentalContracts.id, ended.contract));
			await db.insert(documents).values({
				tenantId: ended.tenant,
				type: 'upload',
				title: 'Betreibungsauszug',
				fileName: 'betreibung.pdf',
				content: 'JVBERi0=',
				createdAt: new Date('2024-06-10T09:00:00.000Z')
			});
			const response = await callApi(`/api/v1/tenants/${ended.tenant}/former-documents`);
			expect(drift(await sample('tenant-former-documents'), await response.json())).toEqual([]);
		} finally {
			await db.delete(documents).where(eq(documents.tenantId, ended.tenant));
			await ended.remove();
		}
	});

	it('GET /contracts/:id/agreements liefert die Felder von contract-agreements.json', async () => {
		const actual = (await (
			await callApi(`/api/v1/contracts/${rental.contract}/agreements?periodStart=2020-01-01&periodEnd=2030-12-31`)
		).json()) as unknown[];
		expect(actual.length).toBeGreaterThan(0);
		expect(drift(await sample('contract-agreements'), actual)).toEqual([]);
	});

		it('GET /categories/:id liefert die Felder von category.json', async () => {
		const name = `Internet ${token}`;
		const own = (await (
			await sendJson('POST', '/api/v1/categories', {
				name,
				nameDE: name,
				nameFR: name,
				nameIT: name,
				nameEN: name,
				isAllowedUtilityCost: true,
				description: 'Glasfaseranschluss im Keller',
				sortOrder: 40
			})
		).json()) as { id: string };
		try {
			const actual = await (await callApi(`/api/v1/categories/${own.id}`)).json();
			expect(drift(await sample('category'), actual)).toEqual([]);
		} finally {
			await callApi(`/api/v1/categories/${own.id}`, { method: 'DELETE' });
		}
	});

	// #583: the invoice forms list every category from here
	it('GET /categories liefert die Felder von categories.json', async () => {
		const actual = await (await callApi('/api/v1/categories?limit=1000')).json();
		expect(drift(await sample('categories'), actual)).toEqual([]);
	});

	// #522: the contract form lists every umlagefähige category from here
	it('GET /categories/allowed liefert die Felder von categories-allowed.json', async () => {
		const actual = await (await callApi('/api/v1/categories/allowed')).json();
		expect(drift(await sample('categories-allowed'), actual)).toEqual([]);
	});

	it('GET /invoices/llm-recipient eines externen Anbieters liefert die Felder von llm-recipient.json', async () => {
		const configured = { ...llmConfig };
		Object.assign(llmConfig, { baseUrl: 'https://llm.example.com/v1', provider: 'Beispiel AG', providerCountry: 'Schweiz' });
		try {
			const actual = await (await callApi('/api/v1/invoices/llm-recipient')).json();
			expect(drift(await sample('llm-recipient'), actual)).toEqual([]);
		} finally {
			Object.assign(llmConfig, configured);
		}
	});

	it('GET /mail-transport liefert die Felder von mail-transport.json', async () => {
		const configured = process.env.MAIL_TRANSPORT;
		process.env.MAIL_TRANSPORT = 'resend';
		try {
			const actual = await (await callApi('/api/v1/mail-transport')).json();
			expect(drift(await sample('mail-transport'), actual)).toEqual([]);
		} finally {
			process.env.MAIL_TRANSPORT = configured;
		}
	});

	it('POST /categories/propose liefert die Felder von category-proposal.json', async () => {
		const llm = openAiCompatible({ isAllowedUtilityCost: false, confidence: 0.9, reasoning: 'Erneuerung' });
		try {
			const actual = await (await sendJson('POST', '/api/v1/categories/propose', { name: 'Dachsanierung' })).json();
			expect(drift(await sample('category-proposal'), actual)).toEqual([]);
		} finally {
			llm.stop();
		}
	});

	it('POST /invoices/extract liefert die Felder von invoice-extraction.json', async () => {
		const read = { invoiceCount: 1, documentType: 'invoice', billingEntityName: 'Muster AG', invoiceNumber: 'R-1', invoiceDate: '2026-03-31', totalAmount: 1000, deductedAmount: 500, servicePeriodStart: '2026-01-01', servicePeriodEnd: '2026-03-31', dueDate: '2026-04-30', description: 'Hauswart', nonAllocableItems: false, confidence: { invoiceDate: 0.4 } };
		const categorized = { category: 'Caretaker', confidence: 0.9, isAllowedUtilityCost: true, reasoning: 'Betrieb' };
		const llm = openAiCompatible((prompt) => (prompt.includes('Die Bilder sind die Seiten') ? read : categorized));
		try {
			const [{ id }] = await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.buildingId, rental.building)).limit(1);
			await db.update(invoices).set({ billingEntityName: 'Muster AG', invoiceNumber: 'R-1' }).where(eq(invoices.id, id));
			const actual = await (
				await sendJson('POST', '/api/v1/invoices/extract', { buildingId: rental.building, fileName: 'r.pdf', pages: ['data:image/png;base64,iVBO'] })
			).json();
			expect(drift(await sample('invoice-extraction'), actual)).toEqual([]);
		} finally {
			llm.stop();
		}
	});

	it('POST /invoices/extract ohne lesbare Antwort der KI liefert die Felder von invoice-extraction-unreadable.json', async () => {
		const llm = openAiCompatible('Ich kann diese Datei nicht lesen.' as never);
		try {
			const actual = await (
				await sendJson('POST', '/api/v1/invoices/extract', { buildingId: rental.building, fileName: 'r.pdf', pages: ['data:image/png;base64,iVBO'] })
			).json();
			expect(drift(await sample('invoice-extraction-unreadable'), actual)).toEqual([]);
		} finally {
			llm.stop();
		}
	});

	it('POST /categories/propose ohne sichere Antwort liefert die Felder von category-proposal-refused.json', async () => {
		const llm = openAiCompatible({ isAllowedUtilityCost: false, confidence: 0.5, reasoning: 'Vielleicht' });
		try {
			const actual = await (await sendJson('POST', '/api/v1/categories/propose', { name: 'Bewachung' })).json();
			expect(drift(await sample('category-proposal-refused'), actual)).toEqual([]);
		} finally {
			llm.stop();
		}
	});

	// #496: the newest Protokoll entry is the one the sample names
	it('GET /export liefert die Felder von data-export.json', async () => {
		await recordStatementCorrection({ id: crypto.randomUUID(), statementNumber: `NK-${token}` });
		const actual = await (await callApi('/api/v1/export?language=de')).json();
		await db.delete(auditLog).where(sql`${auditLog.details}->>'number' = ${`NK-${token}`}`);
		expect(drift(await sample('data-export'), actual)).toEqual([]);
	});

	it('GET /tenants/:id liefert die Felder von tenant.json', async () => {
		const actual = await (await callApi(`/api/v1/tenants/${rental.tenant}`)).json();
		expect(drift(await sample('tenant'), actual)).toEqual([]);
	});

	it('GET /tenants/:id/export liefert die Felder von tenant-export.json', async () => {
		await sendJson('POST', `/api/v1/tenants/${rental.tenant}/documents`, { title: 'Export', fileName: 'e.pdf', content: 'JVBERi0xLjQK' });
		const actual = await (await callApi(`/api/v1/tenants/${rental.tenant}/export`)).json();
		await db.delete(documents).where(and(eq(documents.tenantId, rental.tenant), eq(documents.title, 'Export')));
		expect(drift(await sample('tenant-export'), actual)).toEqual([]);
	});

	it('POST /tenants/:id/documents liefert die Felder von document-uploaded.json, abgelehnt die von document-refused.json', async () => {
		const upload = (content: Buffer) =>
			sendJson('POST', `/api/v1/tenants/${rental.tenant}/documents`, {
				title: 'Betreibungsauszug',
				fileName: 'betreibung.pdf',
				content: content.toString('base64')
			});
		const uploaded = (await (await upload(Buffer.from('%PDF-1.4'))).json()) as { id: string };
		try {
			expect(drift(await sample('document-uploaded'), uploaded)).toEqual([]);
		} finally {
			await callApi(`/api/v1/documents/${uploaded.id}`, { method: 'DELETE' });
		}
		const refused = await (await upload(Buffer.alloc(10 * 1024 * 1024 + 1))).json();
		expect(drift(await sample('document-refused'), refused)).toEqual([]);
	});

	it('GET /contracts/:id/handover/:kind liefert die Felder von handover-start.json (#1521)', async () => {
		const actual = await (await callApi(`/api/v1/contracts/${rental.contract}/handover/move_in`)).json();
		expect(drift(await sample('handover-start'), actual)).toEqual([]);
	});

	it('GET /contracts/:id/handover/move_in liefert mit Vormieter die Felder von handover-start-move-in.json (#1523)', async () => {
		const own = await createRental(`${token}-previous`, { startDate: '2025-04-01', endDate: '2026-03-31', monthlyAdvancePayment: '150' });
		const tenant = await createTenant({ firstName: 'Paul', lastName: `Graf ${token}` });
		const next = await createContract({ apartmentId: own.apartment, tenantId: tenant.id, baseRent: '1000', startDate: '2026-04-01', monthlyAdvancePayment: '150' });
		try {
			const meters = { electricity: '', water: '', heating: '' };
			await sendJson('POST', `/api/v1/contracts/${own.contract}/handover`, { kind: 'move_out', handoverDate: '2026-03-31', present: '', entries: [], meters, keys: null, remarks: '' });
			const actual = (await (await callApi(`/api/v1/contracts/${next.id}/handover/move_in`)).json()) as { previous: unknown };
			expect(actual.previous).not.toBeNull();
			expect(drift(await sample('handover-start-move-in'), actual)).toEqual([]);
		} finally {
			await db.delete(documents).where(eq(documents.tenantId, own.tenant));
			await deleteContract(next.id, true);
			await deleteTenant(tenant.id);
			await own.remove();
		}
	});

	it('POST /statements/payment-import liefert die Felder von payment-import.json, schon übernommen die von payment-import-imported.json, abgelehnt die von payment-import-refused.json', async () => {
		const own = await createRental(`${token}-import`, { startDate: '2024-01-01', monthlyAdvancePayment: '150' });
		const generated = await sendJson('POST', '/api/v1/statements/generate', { contractId: own.contract, buildingId: own.building, ...period });
		const id = ((await generated.json()) as { id: string }).id;
		try {
			await db.update(utilityStatements).set({ balance: '442.90' }).where(eq(utilityStatements.id, id));
			await sendJson('PUT', `/api/v1/statements/${id}/status`, { status: 'sent' });
			const credit = (reference: string) =>
				`<Ntry><Amt Ccy="CHF">100.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><BookgDt><Dt>${swissToday()}</Dt></BookgDt><AcctSvcrRef>${token}-${reference.length}</AcctSvcrRef><NtryDtls><TxDtls><RmtInf><Strd><CdtrRefInf><Ref>${reference}</Ref></CdtrRefInf></Strd></RmtInf></TxDtls></NtryDtls></Ntry>`;
			const file = `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><Ntfctn>${credit(statementQRReference(id))}${credit('1')}</Ntfctn></Document>`;
			const upload = async (files: string[]) => (await sendJson('POST', '/api/v1/statements/payment-import', { files, confirm: true })).json();
			expect(drift(await sample('payment-import'), await upload([file]))).toEqual([]);
			expect(drift(await sample('payment-import-imported'), await upload([file]))).toEqual([]);
			expect(drift(await sample('payment-import-refused'), await upload(['%PDF-1.4']))).toEqual([]);
		} finally {
			await db.delete(utilityStatements).where(eq(utilityStatements.id, id));
			await own.remove();
		}
	});

	it('GET /documents liefert die Felder von documents.json, DELETE einer Mahnung die von document-not-deletable.json', async () => {
		const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString('base64');
		const [reminder] = await db
			.insert(documents)
			.values({ tenantId: rental.tenant, type: 'reminder', reminderLevel: 1, title: 'Zahlungserinnerung', fileName: 'z.pdf', content: jpg, channel: 'letter', status: 'to_send' })
			.returning({ id: documents.id });
		// newest first: the upload is the element `drift` checks
		const uploaded = (await (
			await sendJson('POST', `/api/v1/tenants/${rental.tenant}/documents`, { title: 'Ausweiskopie', fileName: 'ausweis.jpg', content: jpg })
		).json()) as { id: string };
		try {
			const actual = await (await callApi(`/api/v1/documents?tenantId=${rental.tenant}`)).json();
			expect(drift(await sample('documents'), actual)).toEqual([]);
			const refused = await (await callApi(`/api/v1/documents/${reminder.id}`, { method: 'DELETE' })).json();
			expect(drift(await sample('document-not-deletable'), refused)).toEqual([]);
		} finally {
			await callApi(`/api/v1/documents/${uploaded.id}`, { method: 'DELETE' });
			await db.delete(documents).where(eq(documents.id, reminder.id));
		}
	});

	it('GET /apartments liefert die Felder von apartments.json', async () => {
		const actual = await (await callApi(`/api/v1/apartments?buildingId=${rental.building}`)).json();
		expect(drift(await sample('apartments'), actual)).toEqual([]);
	});

	// #664: the move-out hint of the apartment lists, its own route (P2)
	it('GET /apartments/move-outs liefert die Felder von apartment-move-outs.json', async () => {
		const left = await createRental(`${token}-left`, { startDate: '2020-04-01', endDate: '2025-06-30', monthlyAdvancePayment: '0' });
		try {
			await db.update(rentalContracts).set({ terminated: true }).where(eq(rentalContracts.id, left.contract));
			const actual = await (await callApi(`/api/v1/apartments/move-outs?buildingId=${left.building}`)).json();
			expect(drift(await sample('apartment-move-outs'), actual)).toEqual([]);
		} finally {
			await left.remove();
		}
	});

	it('GET /buildings liefert die Felder von buildings.json', async () => {
		const actual = await (await callApi(`/api/v1/buildings?search=${encodeURIComponent(`Ahornhof ${token}`)}`)).json();
		expect(drift(await sample('buildings'), actual)).toEqual([]);
	});

	it('POST /statements/preview, die scheitert, liefert die Felder von statement-calculation-refused.json', async () => {
		const response = await sendJson('POST', '/api/v1/statements/preview', {
			contractId: 'keine-id',
			periodStart: '2024-01-01',
			periodEnd: '2024-12-31'
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('statement-calculation-refused'), await response.json())).toEqual([]);
	});

	it('POST /statements/:id/generate-pdf, das scheitert, liefert die Felder von statement-pdf-failed.json', async () => {
		const iban = await getConfig('iban');
		await setConfig('iban', 'CH9300762011623852957');
		try {
			// a language the PDF has no texts for: an unexpected failure
			const response = await sendJson('POST', `/api/v1/statements/${statementId}/generate-pdf`, { language: 'xx' });
			expect(response.status).toBe(500);
			expect(drift(await sample('statement-pdf-failed'), await response.json())).toEqual([]);
		} finally {
			if (iban) await setConfig('iban', iban);
			else await deleteConfig('iban');
		}
	});

	// #966: a sent Nachzahlung's Zahlungsfrist before the one in the PDF the tenant got
	it('PUT /statements/:id mit einer früheren Zahlungsfrist liefert die Felder von statement-deadline-refused.json', async () => {
		const [before] = await db.select().from(utilityStatements).where(eq(utilityStatements.id, statementId));
		await db.update(utilityStatements).set({ status: 'sent', balance: '120.00' }).where(eq(utilityStatements.id, statementId));
		const [told] = await db
			.insert(documents)
			.values({ tenantId: before.tenantId, statementId, type: 'statement', title: 'Nebenkostenabrechnung', fileName: 'NK.pdf', content: '', channel: 'letter', status: 'sent', sentAt: new Date(), paymentDeadline: '2025-03-31' })
			.returning();
		try {
			const response = await sendJson('PUT', `/api/v1/statements/${statementId}`, { paymentDeadline: '2025-03-01' });
			expect(response.status).toBe(400);
			expect(drift(await sample('statement-deadline-refused'), await response.json())).toEqual([]);
		} finally {
			await db.delete(documents).where(eq(documents.id, told.id));
			// all a PUT that got through would change too (closing review 966-1 C-1)
			const { status, balance, paymentDeadline, pdfBlob, pdfGeneratedAt } = before;
			await db.update(utilityStatements).set({ status, balance, paymentDeadline, pdfBlob, pdfGeneratedAt }).where(eq(utilityStatements.id, statementId));
		}
	});

	it('eine Anfrage, die das Schema verletzt, liefert die Felder von validation-refused.json', async () => {
		const response = await sendJson('POST', '/api/v1/statements/preview', { contractId: 42 });
		expect(response.status).toBe(422);
		expect(drift(await sample('validation-refused'), await response.json())).toEqual([]);
	});

	it('GET /statements/:id/pdf einer unbekannten Abrechnung liefert die Felder von statement-pdf-refused.json', async () => {
		const response = await callApi(`/api/v1/statements/${crypto.randomUUID()}/pdf`);
		expect(response.status).toBe(404);
		expect(drift(await sample('statement-pdf-refused'), await response.json())).toEqual([]);
	});

	// #450: a Nachzahlung's payment part without the town of the Firmenadresse (an installation from before)
	it('POST /statements/:id/generate-pdf ohne vollständige Firmenadresse liefert die Felder von statement-pdf-creditor-refused.json', async () => {
		const saved = await db.select().from(configuration).where(inArray(configuration.key, ['iban', 'company_city']));
		const [{ balance }] = await db.select({ balance: utilityStatements.balance }).from(utilityStatements).where(eq(utilityStatements.id, statementId));
		await db.delete(configuration).where(inArray(configuration.key, ['iban', 'company_city']));
		await db.insert(configuration).values({ key: 'iban', value: 'CH9300762011623852957' });
		await db.update(utilityStatements).set({ balance: '120.00' }).where(eq(utilityStatements.id, statementId));
		try {
			const response = await sendJson('POST', `/api/v1/statements/${statementId}/generate-pdf`, {});
			expect(response.status).toBe(400);
			expect(drift(await sample('statement-pdf-creditor-refused'), await response.json())).toEqual([]);
		} finally {
			await db.update(utilityStatements).set({ balance, pdfBlob: null, pdfGeneratedAt: null }).where(eq(utilityStatements.id, statementId));
			await db.delete(configuration).where(inArray(configuration.key, ['iban', 'company_city']));
			if (saved.length) await db.insert(configuration).values(saved.map(({ key, value }) => ({ key, value })));
		}
	});

	// #667: an overlap names the other contract, here a befristeter one
	it('POST /contracts mit einem überschneidenden Zeitraum liefert die Felder von contract-overlap.json', async () => {
		const fixed = await createRental(crypto.randomUUID(), { startDate: '2020-01-01', endDate: '2020-12-31', monthlyAdvancePayment: '0' });
		try {
			const response = await sendJson('POST', '/api/v1/contracts', {
				tenantId: fixed.tenant,
				apartmentId: fixed.apartment,
				startDate: '2020-06-01',
				baseRent: '900',
				monthlyAdvancePayment: '0'
			});
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-overlap'), await response.json())).toEqual([]);
		} finally {
			await fixed.remove();
		}
	});

	// an unknown tenant: a refusal without a code (#453, code review C-2)
	it('POST /contracts mit einem unbekannten Mieter liefert die Felder von contract-tenant-refused.json', async () => {
		const [contract] = await db.select().from(rentalContracts).where(eq(rentalContracts.id, rental.contract));
		const response = await sendJson('POST', '/api/v1/contracts', {
			tenantId: crypto.randomUUID(),
			apartmentId: contract.apartmentId,
			startDate: '2030-01-01',
			baseRent: '900',
			monthlyAdvancePayment: '0'
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-tenant-refused'), await response.json())).toEqual([]);
	});

	// #368: «Vereinbart ab» before the Vertragsbeginn 01.01.2024
	it('PUT /contracts/:id/agreements mit «Vereinbart ab» vor dem Vertragsbeginn liefert die Felder von contract-agreement-from-refused.json', async () => {
		const [category] = await db.select().from(categories).limit(1);
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}/agreements`, {
			categoryId: category.id,
			agreed: true,
			from: '2023-12-31'
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-agreement-from-refused'), await response.json())).toEqual([]);
	});

	// #453 (#337): «Abgerechnet bis» before the Vertragsbeginn 01.01.2024
	it('PUT /contracts/:id mit «Abgerechnet bis» vor dem Vertragsbeginn liefert die Felder von contract-billed-until-refused.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { billedUntil: '2023-12-31' });
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-billed-until-refused'), await response.json())).toEqual([]);
	});

	// #788 point 5b: the backend refuses an end before the start, and a new end before today unconfirmed
	it('PUT /contracts/:id mit einem Vertragsende vor heute ohne Bestätigung liefert die Felder von contract-end-past.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { endDate: '2025-03-31' });
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-end-past'), await response.json())).toEqual([]);
	});

	it('PUT /contracts/:id mit einem Vertragsende vor dem Vertragsbeginn liefert die Felder von contract-end-before-start.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { endDate: '2001-01-01', confirmPastEnd: true });
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-end-before-start'), await response.json())).toEqual([]);
	});

	// the 2024 statement already bills the days after 31.03.2024
	it('PUT /contracts/:id mit einem Vertragsende vor einer Abrechnung liefert die Felder von contract-end-refused.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { endDate: '2024-03-31', confirmPastEnd: true });
		expect(response.status).toBe(409);
		expect(drift(await sample('contract-end-refused'), await response.json())).toEqual([]);
	});

	// #464: the 2024 draft counts the Akonto from the Vertragsbeginn
	it('PUT /contracts/:id mit einem Akonto in einer abgerechneten Zeit liefert die Felder von contract-advance-refused.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, {
			monthlyAdvancePayment: '200',
			advancePaymentFrom: '2024-07-01'
		});
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-advance-refused'), await response.json())).toEqual([]);
	});

	// #464 (review 464-2 C-11): an end before a later Akonto
	it('PUT /contracts/:id mit einem Vertragsende vor einem späteren Akonto liefert die Felder von contract-end-advance-refused.json', async () => {
		await db.insert(contractAdvancePayments).values({ contractId: rental.contract, validFrom: '2099-01-01', amount: '200' });
		try {
			const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { endDate: '2098-12-31', terminated: true });
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-end-advance-refused'), await response.json())).toEqual([]);
		} finally {
			await db.delete(contractAdvancePayments).where(eq(contractAdvancePayments.validFrom, '2099-01-01'));
		}
	});

	// H-28 (#717): a day that does not exist, refused with its code
	it('DELETE /contracts/:id/advance-payments/:validFrom mit einem Tag, den es nicht gibt, liefert die Felder von contract-advance-day-invalid.json', async () => {
		const response = await callApi(`/api/v1/contracts/${rental.contract}/advance-payments/2024-02-30`, { method: 'DELETE' });
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-advance-day-invalid'), await response.json())).toEqual([]);
	});

	// #464: a later Akonto the 2024 draft counts, entered before the draft (as the demo data could)
	it('DELETE /contracts/:id/advance-payments/:validFrom eines gezählten Akontos liefert die Felder von contract-advance-delete-refused.json', async () => {
		await db.insert(contractAdvancePayments).values({ contractId: rental.contract, validFrom: '2024-07-01', amount: '200' });
		const [{ stored }] = await db
			.update(utilityStatements)
			.set({ totalAdvancePayments: '2100.00' }) // 6 × 150 + 6 × 200: the draft counts the later Akonto
			.where(eq(utilityStatements.id, statementId))
			.returning({ stored: utilityStatements.totalAdvancePayments });
		expect(stored).toBe('2100.00');
		try {
			const response = await callApi(`/api/v1/contracts/${rental.contract}/advance-payments/2024-07-01`, { method: 'DELETE' });
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-advance-delete-refused'), await response.json())).toEqual([]);
		} finally {
			await db.delete(contractAdvancePayments).where(eq(contractAdvancePayments.validFrom, '2024-07-01'));
			await db.update(utilityStatements).set({ totalAdvancePayments: '1800.00' }).where(eq(utilityStatements.id, statementId));
		}
	});

	// #1518, Fachreview 1518-1 V-4: a release before the day it was paid in
	it('PUT /contracts/:id/deposit mit einer Freigabe vor der Einzahlung liefert die Felder von contract-deposit-refused.json', async () => {
		const deposit = { amount: '2850.00', bank: null, account: null, paidOn: '2024-03-15', status: 'released', statusOn: '2024-03-14' };
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}/deposit`, deposit);
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-deposit-refused'), await response.json())).toEqual([]);
	});

	// the 2024 statement bills its rent days: confirmed or not, it stays (#116)
	it('POST /buildings mit einer Wohnungsnummer zweimal liefert die Felder von building-apartment-number-taken.json', async () => {
		const apartment = { number: '101', floor: 1, area: '70', rooms: '3' };
		const response = await sendJson('POST', '/api/v1/buildings', {
			name: `Vertrag ${crypto.randomUUID()}`,
			address: 'Lindenweg 155',
			postalCode: '8400',
			city: 'Winterthur',
			canton: 'ZH',
			apartments: [apartment, apartment]
		});
		expect(response.status).toBe(409);
		expect(drift(await sample('building-apartment-number-taken'), await response.json())).toEqual([]);
	});

	it('DELETE /contracts/:id eines Mietvertrags mit Abrechnung liefert die Felder von contract-delete-refused.json', async () => {
		const response = await callApi(`/api/v1/contracts/${rental.contract}?confirmMistake=true`, { method: 'DELETE' });
		expect(response.status).toBe(409);
		expect(drift(await sample('contract-delete-refused'), await response.json())).toEqual([]);
	});

	// a contract with an end and a notice: null fields are not checked (J2-3)
	it('GET /contracts liefert die Felder von contracts.json', async () => {
		const noticed = await createRental(crypto.randomUUID(), { startDate: '2024-04-01', monthlyAdvancePayment: '150' });
		try {
			await sendJson('PUT', `/api/v1/contracts/${noticed.contract}`, { endDate: '2099-03-31', terminated: true });
			const actual = await (await callApi(`/api/v1/contracts?buildingId=${noticed.building}&limit=1000`)).json();
			expect(drift(await sample('contracts'), actual)).toEqual([]);
			expect(actual).toMatchObject({ contracts: [{ endDate: '2099-03-31', terminated: true }] });
		} finally {
			await noticed.remove();
		}
	});

	it('GET /statements liefert die Felder von statements.json', async () => {
		const actual = await (await callApi(`/api/v1/statements?contractId=${rental.contract}`)).json();
		expect(drift(await sample('statements'), actual)).toEqual([]);
	});

	// #588: the Verteilschlüssel page, the invoice forms and the settings list every key from here
	it('GET /distribution-keys liefert die Felder von distribution-keys.json', async () => {
		const actual = await (await callApi('/api/v1/distribution-keys?limit=1000')).json();
		expect(drift(await sample('distribution-keys'), actual)).toEqual([]);
	});

	it('GET /heating-profiles liefert die Felder von heating-profiles.json', async () => {
		const actual = await (await callApi('/api/v1/heating-profiles?limit=1000')).json();
		expect(drift(await sample('heating-profiles'), actual)).toEqual([]);
	});

	it('GET /statements einer Periode liefert die Felder von period-statements.json', async () => {
		const actual = await (await callApi(`/api/v1/statements?periodStart=${period.periodStart}&periodEnd=${period.periodEnd}&limit=1000`)).json();
		expect(drift(await sample('period-statements'), actual)).toEqual([]);
	});

	it('GET /tenants liefert die Felder von tenants.json', async () => {
		const actual = await (await callApi(`/api/v1/tenants?search=${encodeURIComponent(`Keller ${token}`)}`)).json();
		expect(drift(await sample('tenants'), actual)).toEqual([]);
	});

	it('GET /config liefert die Felder von config.json', async () => {
		const actual = await (await callApi('/api/v1/config')).json();
		expect(drift(await sample('config'), actual)).toEqual([]);
	});

	// #690: an IBAN stored before #450 without name and town of the Firmenadresse, what it lacks named
	it('GET /config liefert ohne Firmenadresse der IBAN die Felder von config-creditor-missing.json', async () => {
		const stored = await db.select().from(configuration).where(inArray(configuration.key, ['iban', 'company_name', 'company_city']));
		await db.delete(configuration).where(inArray(configuration.key, ['company_name', 'company_city']));
		await db.insert(configuration).values({ key: 'iban', value: 'CH9300762011623852957' }).onConflictDoNothing();
		try {
			const actual = await (await callApi('/api/v1/config')).json();
			expect(drift(await sample('config-creditor-missing'), actual)).toEqual([]);
		} finally {
			await db.delete(configuration).where(inArray(configuration.key, ['iban', 'company_name', 'company_city']));
			if (stored.length) await db.insert(configuration).values(stored);
		}
	});

	// #817: the key itself only in the answer that creates it
	it('POST und GET /access-keys liefern die Felder von access-key-created.json und access-keys.json', async () => {
		const created = (await (await sendJson('POST', '/api/v1/access-keys', { name: `Vertrag ${crypto.randomUUID()}` })).json()) as { id: string };
		expect(drift(await sample('access-key-created'), created)).toEqual([]);
		expect(drift(await sample('access-keys'), await (await callApi('/api/v1/access-keys')).json())).toEqual([]);
		await callApi(`/api/v1/access-keys/${created.id}`, { method: 'DELETE' });
	});

	it('GET /audit-log liefert die Felder von audit-log.json', async () => {
		await sendJson('POST', '/api/v1/audit-log/logins', { provider: 'google' });
		const actual = (await (await callApi('/api/v1/audit-log')).json()) as { data: { id: string }[] };
		expect(drift(await sample('audit-log'), actual)).toEqual([]);
		await callApi(`/api/v1/audit-log/${actual.data[0].id}`, { method: 'DELETE' });
	});
});

// Last: they send and pay the statement the tests above read as a draft
describe('API-Verträge der Zahlung', () => {
	it('POST /statements/:id/send an einen Mieter ohne E-Mail-Adresse liefert die Felder von statement-send-refused.json', async () => {
		await db.update(tenants).set({ correspondenceChannel: 'email', email: null }).where(eq(tenants.id, rental.tenant));
		const response = await sendJson('POST', `/api/v1/statements/${statementId}/send`, {});
		await db.update(tenants).set({ correspondenceChannel: 'letter', email: 'anna.keller@example.ch' }).where(eq(tenants.id, rental.tenant));
		expect(response.status).toBe(400);
		expect(drift(await sample('statement-send-refused'), await response.json())).toEqual([]);
	});

	it('PUT /statements/:id/status mit einem Zahlungsdatum vor dem Ende der Abrechnungsperiode liefert die Felder von statement-paid-date-refused.json', async () => {
		await sendJson('PUT', `/api/v1/statements/${statementId}/status`, { status: 'sent' });
		const response = await sendJson('PUT', `/api/v1/statements/${statementId}/status`, { status: 'paid', paidDate: '2020-01-01' });
		expect(response.status).toBe(400);
		expect(drift(await sample('statement-paid-date-refused'), await response.json())).toEqual([]);
	});

	// #454: «Nicht berichtigen» of a statement without a correction due
	it('POST /statements/:id/decline-correction ohne fällige Berichtigung liefert die Felder von statement-correction-not-due.json', async () => {
		const response = await sendJson('POST', `/api/v1/statements/${statementId}/decline-correction`, {});
		expect(response.status).toBe(409);
		expect(drift(await sample('statement-correction-not-due'), await response.json())).toEqual([]);
	});

	it('POST /statements/:id/payment-reset liefert die Felder von statement-payment-reset.json', async () => {
		const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
		// a part payment before the payment that reached the Saldo, so the one kept fills `payments` (#999)
		const { balance } = (await (await callApi(`/api/v1/statements/${statementId}`)).json()) as { balance: string };
		await sendJson('PUT', `/api/v1/statements/${statementId}/status`, { status: 'paid', paidDate: today, paidAmount: Number(balance) < 0 ? '-0.01' : '0.01' });
		await sendJson('PUT', `/api/v1/statements/${statementId}/status`, { status: 'paid', paidDate: today });
		const actual = await (await callApi(`/api/v1/statements/${statementId}/payment-reset`, { method: 'POST' })).json();
		expect(drift(await sample('statement-payment-reset'), actual)).toEqual([]);
		await callApi(`/api/v1/statements/${statementId}/payment-reset`, { method: 'POST' });
	});

	// #524: a change of a sent statement names what only the new PDF prints (after the payment reset above: sent)
	it('PUT /statements/:id einer versendeten Abrechnung liefert die Felder von statement-updated.json', async () => {
		const response = await sendJson('PUT', `/api/v1/statements/${statementId}`, { notes: `Ratenzahlung ${crypto.randomUUID()}` });
		const actual = (await response.json()) as { pdfChange: string | null };
		expect(actual.pdfChange).toBe('notes');
		expect(drift(await sample('statement-updated'), actual)).toEqual([]);
	});

	// #499, code review 499-1 C-1: a contract since 01.07.2023 and its sent statement 2024, so a day before it is left
	it('PUT /contracts/:id mit «Abgerechnet bis» über eine versendete Abrechnung liefert die Felder von contract-billed-until-billed.json', async () => {
		const earlier = await createRental(crypto.randomUUID(), { startDate: '2023-07-01', monthlyAdvancePayment: '100' });
		const [profile] = await db.select({ id: heatingProfiles.id }).from(heatingProfiles).limit(1);
		const generated = await sendJson('POST', '/api/v1/statements/generate', {
			...period,
			contractId: earlier.contract,
			buildingId: earlier.building,
			managementFeePercent: 3,
			heatingProfileId: profile.id
		});
		const { id } = (await generated.json()) as { id: string };
		try {
			await sendJson('PUT', `/api/v1/statements/${id}/status`, { status: 'sent' });
			const response = await sendJson('PUT', `/api/v1/contracts/${earlier.contract}`, { billedUntil: '2024-06-30' });
			expect(response.status).toBe(400);
			expect(drift(await sample('contract-billed-until-billed'), await response.json())).toEqual([]);
		} finally {
			await db.delete(utilityStatements).where(eq(utilityStatements.id, id));
			await earlier.remove();
		}
	});

	// #499: the sent statement 2024 bills those days from the Vertragsbeginn 01.01.2024
	it('PUT /contracts/:id mit «Abgerechnet bis» über die versendete Abrechnung liefert die Felder von contract-billed-until-billed-start.json', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { billedUntil: '2024-06-30' });
		expect(response.status).toBe(400);
		expect(drift(await sample('contract-billed-until-billed-start'), await response.json())).toEqual([]);
	});
});

// After the payment: the paid statement is replaced (#120)
describe('API-Verträge der Berichtigung', () => {
	it('POST /statements/:id/correction liefert die Felder von statement.json, ohne Mietstage die von statement-correction-refused.json', async () => {
		await callApi(`/api/v1/statements/${statementId}/replace`, { method: 'POST' });
		const corrected = await callApi(`/api/v1/statements/${statementId}/correction`, { method: 'POST' });
		expect(corrected.status).toBe(201);
		const { id } = (await corrected.json()) as { id: string };
		expect(drift(await statementSample(), await (await callApi(`/api/v1/statements/${id}`)).json())).toEqual([]);
		await callApi(`/api/v1/statements/${id}`, { method: 'DELETE' });
		await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { startDate: '2025-02-01' });

		const refused = await callApi(`/api/v1/statements/${statementId}/correction`, { method: 'POST' });

		expect(refused.status).toBe(409);
		expect(drift(await sample('statement-correction-refused'), await refused.json())).toEqual([]);
	});

	// #576: the sign-in page asks before there is a session
	it('/auth/password liefert die Felder von auth-password*.json', async () => {
		const email = `vertrag-${token}@dwello.test`;
		const post = (password: string) =>
			app.handle(new Request('http://localhost/api/v1/auth/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) }));
		await sendJson('PUT', '/api/v1/local-accounts', { email, password: 'Vertrags-Passwort' });
		try {
			expect(drift(await sample('auth-password-available'), await (await app.handle(new Request('http://localhost/api/v1/auth/password'))).json())).toEqual([]);
			expect(drift(await sample('auth-password'), await (await post('Vertrags-Passwort')).json())).toEqual([]);
			expect(drift(await sample('auth-password-invalid'), await (await post('falsch')).json())).toEqual([]);
			for (let attempt = 0; attempt < 4; attempt++) await post('falsch');
			expect(drift(await sample('auth-password-locked'), await (await post('Vertrags-Passwort')).json())).toEqual([]);
		} finally {
			await callApi(`/api/v1/local-accounts/${encodeURIComponent(email)}`, { method: 'DELETE' });
		}
	});

	// #1527: the role the BFF asks for on every page, and the end of a deactivated user's session
	it('/users/me liefert die Felder von users-me.json und user-deactivated.json', async () => {
		const email = `vertrag-${crypto.randomUUID().slice(0, 8)}@example.com`;
		await db.insert(users).values({ email, role: 'manager' });
		try {
			expect(drift(await sample('users-me'), await (await callApiAs(email, '/api/v1/users/me')).json())).toEqual([]);
			await db.update(users).set({ active: false }).where(eq(users.email, email));
			const refused = await callApiAs(email, '/api/v1/users/me');
			expect(refused.status).toBe(401);
			expect(drift(await sample('user-deactivated'), await refused.json())).toEqual([]);
		} finally {
			await db.delete(users).where(eq(users.email, email));
		}
	});

	// security audit (decided 16.12.2026): a Google address no Administrator added is refused
	it('/users/me lehnt eine nicht hinzugefügte Adresse mit den Feldern von user-not-added.json ab', async () => {
		const refused = await callApiAs(`nicht-hinzugefuegt-${crypto.randomUUID().slice(0, 8)}@example.com`, '/api/v1/users/me');
		expect(refused.status).toBe(401);
		expect(drift(await sample('user-not-added'), await refused.json())).toEqual([]);
	});

	// #1528: every change of a Betrachter
	it('eine Änderung eines Betrachters liefert die Felder von viewer-read-only.json', async () => {
		const email = `vertrag-${crypto.randomUUID().slice(0, 8)}@example.com`;
		await db.insert(users).values({ email, role: 'viewer' });
		try {
			const refused = await callApiAs(email, '/api/v1/buildings', { method: 'POST', body: JSON.stringify({ name: 'x' }) });
			expect(refused.status).toBe(403);
			expect(drift(await sample('viewer-read-only'), await refused.json())).toEqual([]);
		} finally {
			await db.delete(users).where(eq(users.email, email));
		}
	});

	// #1527: the users page and the page of an Einladungslink
	it('/users und /invitations liefern die Felder von users.json, user-added.json, invitation*.json', async () => {
		const email = `vertrag-${crypto.randomUUID().slice(0, 8)}@example.com`;
		try {
			const added = (await (await sendJson('POST', '/api/v1/users', { email, role: 'manager' })).json()) as { invitation: string };
			expect(drift(await sample('user-added'), added)).toEqual([]);
			expect(drift(await sample('users'), await (await callApi('/api/v1/users')).json())).toEqual([]);
			const patched = await sendJson('PATCH', `/api/v1/users/${(added as unknown as { id: string }).id}`, { role: 'administrator' });
			expect(drift(await sample('user'), await patched.json())).toEqual([]);
			const invitation = await app.handle(new Request(`http://localhost/api/v1/invitations/${added.invitation}`));
			expect(drift(await sample('invitation'), await invitation.json())).toEqual([]);
			const invalid = await app.handle(new Request('http://localhost/api/v1/invitations/nicht-mehr-gueltig'));
			expect(invalid.status).toBe(404);
			expect(drift(await sample('invitation-invalid'), await invalid.json())).toEqual([]);
		} finally {
			await db.delete(users).where(eq(users.email, email));
		}
	});

	// #1527: the refusal at the last active Administrator (the others deactivated for this test, files run one by one)
	it('PATCH /users/:id des letzten Administrators liefert die Felder von user-last-administrator.json', async () => {
		const email = `letzter-${crypto.randomUUID().slice(0, 8)}@example.com`;
		const [{ id }] = await db.insert(users).values({ email, role: 'administrator' }).returning({ id: users.id });
		const others = await db
			.update(users)
			.set({ active: false })
			.where(and(eq(users.role, 'administrator'), eq(users.active, true), ne(users.id, id)))
			.returning({ id: users.id });
		try {
			const refused = await callApiAs(email, `/api/v1/users/${id}`, { method: 'PATCH', body: JSON.stringify({ active: false }) });
			expect(refused.status).toBe(409);
			expect(drift(await sample('user-last-administrator'), await refused.json())).toEqual([]);
		} finally {
			if (others.length) await db.update(users).set({ active: true }).where(inArray(users.id, others.map((other) => other.id)));
			await db.delete(users).where(eq(users.id, id));
		}
	});

	// #577: the setup before there is any account, and the download of the local KI's model
	it('/setup liefert die Felder von setup*.json', async () => {
		const post = (code: string) =>
			app.handle(
				new Request('http://localhost/api/v1/setup', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ code, email: `einrichtung-${token}@dwello.test`, password: 'Vertrags-Passwort' })
				})
			);
		process.env.SETUP_CODE = 'VERT-RAG1';
		await db.delete(localAccounts);
		try {
			expect(drift(await sample('setup-needed'), await (await app.handle(new Request('http://localhost/api/v1/setup'))).json())).toEqual([]);
			expect(drift(await sample('setup-code-invalid'), await (await post('FALS-CHER')).json())).toEqual([]);
			// #1306: an address longer than its column, refused at its field
			const long = await app.handle(
				new Request('http://localhost/api/v1/setup', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ code: 'VERT-RAG1', email: `${'a'.repeat(244)}@dwello.test`, password: 'Vertrags-Passwort' })
				})
			);
			expect(drift(await sample('setup-text-too-long'), await long.json())).toEqual([]);
			expect(drift(await sample('setup'), await (await post('VERT-RAG1')).json())).toEqual([]);
			expect(drift(await sample('setup-done'), await (await post('VERT-RAG1')).json())).toEqual([]);
			await db.delete(localAccounts);
			for (let attempt = 0; attempt < 4; attempt++) await post('FALS-CHER');
			expect(drift(await sample('setup-locked'), await (await post('VERT-RAG1')).json())).toEqual([]);
		} finally {
			resetSetupAttempts();
			delete process.env.SETUP_CODE;
			await db.delete(localAccounts);
		}
	});

	// #580: the KI set in the browser
	it('/ki-settings liefert die Felder von ki-settings*.json', async () => {
		const { byOperator } = llmConfig;
		const encryptionKey = process.env.ENCRYPTION_KEY;
		llmConfig.byOperator = false;
		process.env.ENCRYPTION_KEY = 'vertrags-schluessel';
		const provider = { mode: 'provider', baseUrl: 'http://127.0.0.1:9/v1', apiKey: 'falsch', model: 'bild-modell' };
		try {
			const incomplete = await sendJson('PUT', '/api/v1/ki-settings', { ...provider, providerCountry: 'Deutschland' });
			expect(drift(await sample('ki-settings-incomplete'), await incomplete.json())).toEqual([]);
			const invalid = await sendJson('POST', '/api/v1/ki-settings/check', { ...provider, baseUrl: 'ftp://127.0.0.1:9/v1' });
			expect(drift(await sample('ki-settings-address-invalid'), await invalid.json())).toEqual([]);
			await sendJson('PUT', '/api/v1/ki-settings', { ...provider, provider: 'Muster KI AG', providerCountry: 'Deutschland', confirmed: true });
			expect(drift(await sample('ki-settings'), await (await callApi('/api/v1/ki-settings')).json())).toEqual([]);
			const check = await sendJson('POST', '/api/v1/ki-settings/check', provider);
			expect(drift(await sample('ki-settings-check'), await check.json())).toEqual([]);
		} finally {
			await db.execute(sql`DELETE FROM ki_settings`);
			llmConfig.byOperator = byOperator;
			if (encryptionKey === undefined) delete process.env.ENCRYPTION_KEY;
			else process.env.ENCRYPTION_KEY = encryptionKey;
		}
	});

	it('/ki/model liefert die Felder von ki-model-loading.json', async () => {
		const ollama = Bun.serve({
			port: 0,
			fetch: (request) =>
				new URL(request.url).pathname === '/api/tags'
					? Response.json({ models: [] })
					: new Response(`${JSON.stringify({ status: 'pulling x', total: 100, completed: 40 })}\n`)
		});
		try {
			await loadModel({ baseUrl: `http://127.0.0.1:${ollama.port}/v1`, model: 'm', local: true });
			expect(drift(await sample('ki-model-loading'), await (await callApi('/api/v1/ki/model')).json())).toEqual([]);
		} finally {
			ollama.stop(true);
		}
	});
});

// #852: the UI shows a refusal only by its code, so its tests read these bodies with their codes
describe('API-Verträge der Ablehnungen mit Code', () => {
	const token = crypto.randomUUID();
	const categoryRecords = apiRecords('categories');
	const profiles = apiRecords('heating-profiles');
	const keys = apiRecords('distribution-keys');
	const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
	const shares = Object.fromEntries(months.map((month, i) => [`${month}Pct`, i === 0 ? 12 : 8]));
	const category = (name: string) =>
		categoryRecords.create({ name, nameDE: name, nameFR: name, nameIT: name, nameEN: name, isAllowedUtilityCost: true, sortOrder: 40 });
	let previous: { profile: string | null; key: string | null };
	let removeBuilding = async () => {};

	beforeAll(async () => {
		previous = { profile: await getConfig('default_heating_profile_id'), key: await getConfig('default_distribution_key_id') };
	});

	afterAll(async () => {
		for (const [key, value] of [['default_heating_profile_id', previous.profile], ['default_distribution_key_id', previous.key]] as const)
			if (value) await setConfig(key, value);
			else await deleteConfig(key);
		await removeBuilding();
		await categoryRecords.removeAll();
		await profiles.removeAll();
		await keys.removeAll();
	});

	it('POST /categories mit einem vergebenen Namen liefert die Felder von category-name-taken.json', async () => {
		await category(`Treppenhaus ${token}`);
		const response = await category(`Treppenhaus ${token}`);
		expect(response.status).toBe(409);
		expect(drift(await sample('category-name-taken'), await response.json())).toEqual([]);
	});

	it('DELETE /categories/:id einer verwendeten Kategorie liefert die Felder von category-in-use.json', async () => {
		const id = await idOf(await category(`Verwendet ${token}`));
		removeBuilding = await invoicedBuilding(`Kategorienhaus ${token}`, { categoryId: id });
		const response = await callApi(`/api/v1/categories/${id}`, { method: 'DELETE' });
		expect(response.status).toBe(409);
		expect(drift(await sample('category-in-use'), await response.json())).toEqual([]);
	});

	// #1160: a position of the statement of beforeAll in a category without invoices
	it('DELETE /categories/:id einer Kategorie in einer Abrechnung liefert die Felder von category-in-statement.json', async () => {
		const id = await idOf(await category(`Abgerechnet ${token}`));
		const [item] = await db
			.insert(utilityStatementLineItems)
			.values({ statementId, categoryId: id, description: `Abgerechnet ${token}`, totalAmount: '0.00', tenantShare: '0.00' })
			.returning();
		try {
			const response = await callApi(`/api/v1/categories/${id}`, { method: 'DELETE' });
			expect(response.status).toBe(409);
			expect(drift(await sample('category-in-statement'), await response.json())).toEqual([]);
		} finally {
			await db.delete(utilityStatementLineItems).where(eq(utilityStatementLineItems.id, item.id));
		}
	});

	it('POST /heating-profiles mit einem vergebenen Namen liefert die Felder von heating-profile-name-taken.json', async () => {
		await profiles.create({ name: `Bergtal ${token}`, ...shares });
		const response = await profiles.create({ name: `Bergtal ${token}`, ...shares });
		expect(response.status).toBe(409);
		expect(drift(await sample('heating-profile-name-taken'), await response.json())).toEqual([]);
	});

	it('DELETE /heating-profiles/:id des Standards liefert die Felder von heating-profile-default-refused.json', async () => {
		const id = await idOf(await profiles.create({ name: `Standard ${token}`, ...shares }));
		await setConfig('default_heating_profile_id', id);
		const response = await profiles.send('DELETE', `/${id}`);
		expect(response.status).toBe(409);
		expect(drift(await sample('heating-profile-default-refused'), await response.json())).toEqual([]);
	});

	it('DELETE /distribution-keys/:id des Standards liefert die Felder von distribution-key-default-refused.json', async () => {
		const id = await idOf(await keys.create({ name: `Standard ${token}`, nameDE: `Standard ${token}`, formula: '{area}' }));
		await setConfig('default_distribution_key_id', id);
		const response = await keys.send('DELETE', `/${id}`);
		expect(response.status).toBe(409);
		expect(drift(await sample('distribution-key-default-refused'), await response.json())).toEqual([]);
	});

	// #1255: a position of the statement of beforeAll by a key without invoices
	it('DELETE /distribution-keys/:id eines Verteilschlüssels in einer Abrechnung liefert die Felder von distribution-key-in-statement.json', async () => {
		const id = await idOf(await keys.create({ name: `Abgerechnet ${token}`, nameDE: `Abgerechnet ${token}`, formula: '{area}' }));
		const [item] = await db
			.insert(utilityStatementLineItems)
			.values({ statementId, distributionKeyId: id, description: `Abgerechnet ${token}`, totalAmount: '0.00', tenantShare: '0.00' })
			.returning();
		try {
			const response = await keys.send('DELETE', `/${id}`);
			expect(response.status).toBe(409);
			expect(drift(await sample('distribution-key-in-statement'), await response.json())).toEqual([]);
		} finally {
			await db.delete(utilityStatementLineItems).where(eq(utilityStatementLineItems.id, item.id));
		}
	});

	it('POST /distribution-keys mit einem vergebenen Namen liefert die Felder von distribution-key-name-taken.json', async () => {
		const key = { name: `Zimmer ${token}`, nameDE: `Zimmer ${token}`, formula: '{rooms}' };
		await keys.create(key);
		const response = await keys.create(key);
		expect(response.status).toBe(409);
		expect(drift(await sample('distribution-key-name-taken'), await response.json())).toEqual([]);
	});

	// #1200: with the errors of the formula of the same save
	it('POST /distribution-keys mit einem vergebenen Namen und einer fehlerhaften Formel liefert die Felder von distribution-key-name-taken-formula.json', async () => {
		const key = { name: `Lift ${token}`, nameDE: `Lift ${token}`, formula: '{rooms}' };
		await keys.create(key);
		const response = await keys.create({ ...key, formula: '({area}' });
		expect(response.status).toBe(409);
		expect(drift(await sample('distribution-key-name-taken-formula'), await response.json())).toEqual([]);
	});

	it('DELETE /documents/:id eines gelöschten Dokuments liefert die Felder von document-not-found.json', async () => {
		const response = await callApi(`/api/v1/documents/${crypto.randomUUID()}`, { method: 'DELETE' });
		expect(response.status).toBe(404);
		expect(drift(await sample('document-not-found'), await response.json())).toEqual([]);
	});

	// #1093: the file of a Dokument or the Beleg of an invoice deleted meanwhile
	it('GET /documents/:id/pdf eines gelöschten Dokuments liefert die Felder von document-not-found.json', async () => {
		const response = await callApi(`/api/v1/documents/${crypto.randomUUID()}/pdf`);
		expect(response.status).toBe(404);
		expect(drift(await sample('document-not-found'), await response.json())).toEqual([]);
	});

	it('GET /invoices/:id/document einer gelöschten Rechnung liefert die Felder von invoice-not-found.json', async () => {
		const response = await callApi(`/api/v1/invoices/${crypto.randomUUID()}/document`);
		expect(response.status).toBe(404);
		expect(drift(await sample('invoice-not-found'), await response.json())).toEqual([]);
	});

	it('PUT /documents/:id/sent eines gelöschten Dokuments liefert die Felder von document-not-found.json', async () => {
		const response = await sendJson('PUT', `/api/v1/documents/${crypto.randomUUID()}/sent`, {});
		expect(response.status).toBe(404);
		expect(drift(await sample('document-not-found'), await response.json())).toEqual([]);
	});

	it('POST /distribution-keys mit einer ungültigen Formel liefert die Felder von formula-refused.json', async () => {
		const response = await keys.create({ name: `Personen ${token}`, nameDE: `Personen ${token}`, formula: '{persons}' });
		expect(response.status).toBe(400);
		expect(drift(await sample('formula-refused'), await response.json())).toEqual([]);
	});
});
