import { createBdd, type DataTable } from 'playwright-bdd';
import { test } from '../fixtures/test';
import { chosenCpiBase, rentBasisHelpText, rentBasisMissingText, shownRentBasis } from '../questions/rent-basis';
import { enterCpiMonth, recordRentBasis, recordRentBasisWithEnterInMonth } from '../tasks/rent-basis';

const { Given, When, Then } = createBdd(test);

// «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524, #1532)
const fields: Record<string, string> = {
	Referenzzinssatz: 'referenceRate',
	'Landesindex der Konsumentenpreise': 'cpi',
	'Monat des Landesindex': 'cpiMonth',
	'Basis des Landesindex': 'cpiBase',
	'Letzte Mietzinsfestsetzung': 'rentFixedOn'
};

Given('im Mietvertrag von {string} ist die Mietzinsgrundlage erfasst:', async ({ seed }, tenant: string, table: DataTable) => {
	const rows = Object.entries(table.rowsHash()).map(([row, value]) => [fields[row], value]);
	await seed.rentBasis(tenant, Object.fromEntries(rows));
});

When('der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:', async ({ verwalter }, table: DataTable) => {
	await verwalter.attemptsTo(recordRentBasis(table.rowsHash()));
});

When(
	'der Liegenschaftsverwalter die Mietzinsgrundlage erfasst und im Monat des Landesindex mit der Eingabetaste speichert:',
	async ({ verwalter }, table: DataTable) => {
		await verwalter.attemptsTo(recordRentBasisWithEnterInMonth(table.rowsHash()));
	}
);

When('der Liegenschaftsverwalter beim Landesindex den Monat {string} einträgt', async ({ verwalter }, month: string) => {
	await verwalter.attemptsTo(enterCpiMonth(month));
});

Then('zeigt der Mietvertrag die Mietzinsgrundlage:', async ({ verwalter }, table: DataTable) => {
	for (const [row, text] of Object.entries(table.rowsHash()))
		await verwalter.sees(shownRentBasis[row as keyof typeof shownRentBasis]).toBe(text);
});

Then('ist als Basis des Landesindex {string} gewählt', async ({ verwalter }, base: string) => {
	await verwalter.sees(chosenCpiBase).toBe(base);
});

Then(
	'erfährt der Liegenschaftsverwalter bei der Mietzinsgrundlage, dass die Werte im Mietvertrag oder in der Mitteilung der letzten Mietzinsanpassung stehen',
	async ({ verwalter }) => {
		await verwalter.sees(rentBasisHelpText).toContain('im Mietvertrag oder in der Mitteilung der letzten Mietzinsanpassung');
	}
);

Then('zeigt der Mietvertrag, dass die Mietzinsgrundlage nicht erfasst ist', async ({ verwalter }) => {
	await verwalter.sees(rentBasisMissingText).toContain('Die Mietzinsgrundlage ist nicht erfasst');
});
