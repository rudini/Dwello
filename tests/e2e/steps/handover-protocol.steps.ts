import { createBdd } from 'playwright-bdd';
import { inDays, swissDate } from '../fixtures/dates';
import { test } from '../fixtures/test';
import { documentFor } from '../questions/documents';
import { handoverOffered, previousMoveOut, proposedHandoverDay, recordedDefect } from '../questions/handover-protocol';
import { pagePath } from '../questions/navigation';
import {
	createHandover,
	handoverFails,
	openPreviousMoveOut,
	recordDefect,
	recordKeys,
	recordMeter,
	startHandover
} from '../tasks/handover-protocol';
import { openDocument } from '../tasks/tenant-documents';

const { Given, When, Then } = createBdd(test);

const KINDS = { Einzug: 'move_in', Auszug: 'move_out' } as const;

When(/^der Liegenschaftsverwalter das Übergabeprotokoll zum (Einzug|Auszug) beginnt$/, async ({ verwalter }, kind: keyof typeof KINDS) => {
	await verwalter.attemptsTo(startHandover(KINDS[kind]));
});

Then('schlägt das Protokoll als Übergabetag den {string} vor', async ({ verwalter }, day: string) => {
	await verwalter.sees(proposedHandoverDay).toBe(day);
});

When(
	'der Liegenschaftsverwalter in {string} bei {string} den Mangel {string} erfasst',
	async ({ verwalter }, room: string, item: string, note: string) => {
		await verwalter.attemptsTo(recordDefect(room, item, note));
	}
);

When(
	'der Liegenschaftsverwalter in {string} bei {string} den Mangel {string} erfasst, für den der Mieter haftet',
	async ({ verwalter }, room: string, item: string, note: string) => {
		await verwalter.attemptsTo(recordDefect(room, item, note, 'tenant'));
	}
);

When(
	'der Liegenschaftsverwalter in {string} bei {string} den Mangel {string} als normale Abnützung erfasst',
	async ({ verwalter }, room: string, item: string, note: string) => {
		await verwalter.attemptsTo(recordDefect(room, item, note, 'wear'));
	}
);

When('der Liegenschaftsverwalter beim Zählerstand {string} {string} erfasst', async ({ verwalter }, meter: string, reading: string) => {
	await verwalter.attemptsTo(recordMeter(meter, reading));
});

When('der Liegenschaftsverwalter {string} übergebene Schlüssel erfasst', async ({ verwalter }, count: string) => {
	await verwalter.attemptsTo(recordKeys(count));
});

When('der Liegenschaftsverwalter das Übergabeprotokoll erstellt', async ({ verwalter }) => {
	await verwalter.attemptsTo(createHandover);
});

When('der Liegenschaftsverwalter das Dokument {string} herunterlädt', async ({ verwalter }, title: string) => {
	await verwalter.attemptsTo(openDocument(title));
});

Then('ist der Liegenschaftsverwalter auf der Detailseite des Mieters {string}', async ({ verwalter, seed }, tenant: string) => {
	await verwalter.sees(pagePath).toBe(`/tenants/${seed.idOf(tenant)}`);
});

Then('liegt beim Mieter das Dokument {string}, heute erstellt', async ({ verwalter }, title: string) => {
	await verwalter.sees(documentFor(title, '')).toContain(`Erstellt am ${swissDate(inDays(0))}`);
});

Then('bietet der Mietvertrag das Übergabeprotokoll zum Einzug an', async ({ verwalter }) => {
	await verwalter.sees(handoverOffered('move_in')).toBe(true);
});

Then('bietet der Mietvertrag kein Übergabeprotokoll zum Auszug an', async ({ verwalter }) => {
	await verwalter.sees(handoverOffered('move_out')).toBe(false);
});

Given('das Erstellen von Übergabeprotokollen für {string} ist gestört', async ({ verwalter, seed }, tenant: string) => {
	await verwalter.attemptsTo(handoverFails(seed.idOf(`Mietvertrag ${tenant}`)!, 'move_in'));
});

Then(
	'ist in {string} bei {string} weiterhin der Mangel {string} erfasst',
	async ({ verwalter }, room: string, item: string, note: string) => {
		await verwalter.sees(recordedDefect(room, item)).toBe(note);
	}
);

Given('zum Auszug von {string} am {string} gibt es ein Übergabeprotokoll', async ({ seed }, tenant: string, day: string) => {
	await seed.handover(tenant, 'move_out', day);
});

When('der Liegenschaftsverwalter das Protokoll zum Auszug des Vormieters herunterlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(openPreviousMoveOut);
});

Then('steht beim Vormieter {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(previousMoveOut).toBe(text);
});
