import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/test';
import { day, inDays } from '../fixtures/dates';
import {
	linksOfListedContract,
	listedAmount,
	listedContract,
	listedContractCount,
	missingStatementOfContract
} from '../questions/contracts';
import { pageAddress, pageTitle } from '../questions/navigation';
import {
	filterContracts,
	openContractList,
	searchContracts,
	startNewContract,
	viewContract
} from '../tasks/contracts';

const { Given, When, Then } = createBdd(test);

Given('der Mieter {string} existiert', async ({ seed }, title: string) => {
	await seed.tenant(title);
});

Given(
	'{string} mietet die Wohnung {string} seit {string} für {string} Franken',
	async ({ seed }, tenant: string, apartment: string, startDate: string, baseRent: string) => {
		await seed.contract(tenant, apartment, { startDate: day(startDate), baseRent });
	}
);

Given(
	'{string} mietete die Wohnung {string} von {string} bis {string} für {string} Franken',
	async ({ seed }, tenant: string, apartment: string, startDate: string, endDate: string, baseRent: string) => {
		await seed.contract(tenant, apartment, { startDate: day(startDate), endDate: day(endDate), baseRent });
	}
);

// «mietet … befristet»: an agreed end not reached yet, not terminated (#76)
Given(
	'{string} mietete/mietet die Wohnung {string} (befristet )von {string} bis {string} für {string} Franken mit {string} Franken Akonto',
	async (
		{ seed },
		tenant: string,
		apartment: string,
		startDate: string,
		endDate: string,
		baseRent: string,
		monthlyAdvancePayment: string
	) => {
		await seed.contract(tenant, apartment, { startDate: day(startDate), endDate: day(endDate), baseRent, monthlyAdvancePayment });
	}
);

// the row's period ends with how the contract ends: «…, befristet» or «…, gekündigt»
Then(
	'nennt die Mietvertragsliste den Mietvertrag von {string} {string}',
	async ({ verwalter, names }, tenant: string, kind: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(openContractList);
		await verwalter.attemptsTo(searchContracts(name));
		await verwalter.sees(listedContract(name)).toContain(`, ${kind}`);
	}
);

Given('der Liegenschaftsverwalter ist auf der Mietvertragsliste', async ({ verwalter }) => {
	await verwalter.attemptsTo(openContractList);
});

Then(
	'sieht der Liegenschaftsverwalter den Mietvertrag von {string} mit dem Status {string}',
	async ({ verwalter, names }, tenant: string, status: string) => {
		await verwalter.sees(listedContract(names.get(tenant) ?? tenant)).toContain(status);
	}
);

// from any page: a running contract reads «seit TT.MM.JJJJ, unbefristet» in the list
Then(
	'beginnt der Mietvertrag von {string} laut Liste seit {string}',
	async ({ verwalter, names }, tenant: string, date: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(openContractList);
		await verwalter.attemptsTo(searchContracts(name));
		await verwalter.sees(listedContract(name)).toContain(`seit ${date}`);
	}
);

Then(
	'beginnt der Mietvertrag von {string} laut Liste am {string}',
	async ({ verwalter, names }, tenant: string, date: string) => {
		await verwalter.sees(listedContract(names.get(tenant) ?? tenant)).toContain(`ab ${date}`);
	}
);

Then(
	'nennt die Mietvertragsliste für {string} die Nettomiete {string} und monatlich total {string}',
	async ({ verwalter, names }, tenant: string, baseRent: string, total: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.sees(listedAmount(name, 'Nettomiete')).toBe(baseRent);
		await verwalter.sees(listedAmount(name, 'Monatlich total')).toBe(total);
	}
);

When('der Liegenschaftsverwalter nach dem Mieter {string} sucht', async ({ verwalter, names }, tenant: string) => {
	await verwalter.attemptsTo(searchContracts(names.get(tenant) ?? tenant));
});

Then('die Mietvertragsliste enthält genau {int} Mietvertrag', async ({ verwalter }, count: number) => {
	await verwalter.sees(listedContractCount).toBe(count);
});

// #682: each with its own Mieter, so the list has more than one page
Given(
	'im Gebäude {string} gibt es {int} weitere vermietete Wohnungen',
	async ({ seed }, building: string, count: number) => {
		for (let i = 1; i <= count; i++) {
			const number = `9.${String(i).padStart(2, '0')}`;
			await seed.apartment(building, number, 'vacant');
			await seed.tenant(`Mieter ${number}`);
			await seed.contract(`Mieter ${number}`, number, { startDate: '2024-04-01', baseRent: '900' });
		}
	}
);

When(
	'der Liegenschaftsverwalter die Mietverträge nach dem Gebäude {string} filtert',
	async ({ verwalter, seed }, building: string) => {
		await verwalter.attemptsTo(filterContracts({ buildingId: seed.idOf(building) }));
	}
);

When(
	'der Liegenschaftsverwalter die beendeten Mietverträge im Gebäude {string} anzeigt',
	async ({ verwalter, seed }, building: string) => {
		await verwalter.attemptsTo(filterContracts({ buildingId: seed.idOf(building), status: 'ended' }));
	}
);

When('der Liegenschaftsverwalter einen neuen Mietvertrag erfassen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(startNewContract);
});

When('der Liegenschaftsverwalter den Mietvertrag von {string} ansieht', async ({ verwalter, names }, tenant: string) => {
	await verwalter.attemptsTo(viewContract(names.get(tenant) ?? tenant));
});

Then(
	'ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von {string}',
	async ({ verwalter, names }, tenant: string) => {
		await verwalter.sees(pageTitle).toBe(`Mietvertrag - ${names.get(tenant) ?? tenant} - Dwello`);
	}
);

Then('ist der Liegenschaftsverwalter auf der Mietvertragsliste', async ({ verwalter }) => {
	await verwalter.sees(pageAddress).toMatch(/\/contracts$/);
});

Then(
	'zeigt die Mietvertragsliste beim Mietvertrag von {string} {string}',
	async ({ verwalter, names }, tenant: string, note: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(openContractList, searchContracts(name));
		await verwalter.sees(missingStatementOfContract(name)).toBe(note);
	}
);

Then(
	'zeigt die Mietvertragsliste beim Mietvertrag von {string} keine fehlende Abrechnung',
	async ({ verwalter, names }, tenant: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(openContractList, searchContracts(name));
		await verwalter.sees(listedContract(name)).toContain(name);
		await verwalter.sees(missingStatementOfContract(name)).toBeNull();
	}
);

// #664: a Vertragsende today, with the next tenant from tomorrow
Given(
	'{string} mietet die Wohnung {string} seit {string} bis heute für {string} Franken',
	async ({ seed }, tenant: string, apartment: string, startDate: string, baseRent: string) => {
		await seed.contract(tenant, apartment, { startDate, endDate: inDays(0), baseRent });
	}
);

Given(
	'{string} mietet die Wohnung {string} ab morgen für {string} Franken',
	async ({ seed }, tenant: string, apartment: string, baseRent: string) => {
		await seed.contract(tenant, apartment, { startDate: inDays(1), baseRent });
	}
);

Then(
	'führt die Zeile des Mietvertrags von {string} nur mit dem Link {string} weiter',
	async ({ verwalter, names }, tenant: string, link: string) => {
		await verwalter.sees(linksOfListedContract(names.get(tenant) ?? tenant)).toEqual([names.get(link) ?? link]);
	}
);
