import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
vi.mock('$app/stores', () => ({
	page: {
		subscribe: (run: (value: unknown) => void) => (
			run({ url: new URL('http://localhost/config/audit-log') }),
			() => {}
		)
	}
}));

import AuditLogPage from '../routes/config/audit-log/+page.svelte';
import { allByTestId, byTestId, click, show } from './helpers/dom';

const entry = { id: 'a1', when: '17.10.2026, 14:05', text: 'Anmeldung mit Google', user: 'Benutzer: anna@example.ch' };

// Protokoll (#357): Einträge mit Zeitpunkt, einzeln zu löschen, und ein Hinweis, solange keiner da ist
describe('Protokoll unter den Einstellungen', () => {
	it('zeigt jeden Eintrag mit Zeitpunkt', () => {
		show(AuditLogPage, { data: { entries: [entry] }, form: null } as never);

		expect(allByTestId('audit-entry')).toHaveLength(1);
		expect(byTestId('audit-entry-date')?.textContent).toBe('17.10.2026, 14:05');
		expect(byTestId('audit-entry-text')?.textContent).toBe('Anmeldung mit Google');
	});

	// #1529: der Benutzer jedes Eintrags; Einträge, die Dwello selbst schreibt, nennen keinen
	it('nennt beim Eintrag den Benutzer, wo einer erfasst ist', () => {
		show(AuditLogPage, { data: { entries: [entry, { ...entry, id: 'a2', user: '' }] }, form: null } as never);

		expect(allByTestId('audit-entry-user').map((user) => user.textContent)).toEqual(['Benutzer: anna@example.ch']);
	});

	// #746: 50 entries a page; the older ones on the next
	it('führt zu den älteren Einträgen, wenn es mehr gibt, als eine Seite zeigt', () => {
		show(AuditLogPage, {
			data: { entries: [entry], page: 1, pageSize: 50, total: 51 },
			form: null
		} as never);

		expect(byTestId('pagination-next')?.getAttribute('href')).toBe('/config/audit-log?page=2');
	});

	it('sagt, was hier erscheint, solange es keine Einträge gibt', () => {
		show(AuditLogPage, { data: { entries: [] }, form: null } as never);

		expect(byTestId('audit-log-empty')?.textContent).toContain('Noch keine Einträge');
		// #447 (decided in #402, point 8): everything the glossary row «Protokoll» names
		expect(byTestId('audit-log-empty')?.textContent).toContain(
			'Änderungen der vorgeschlagenen Verwaltungspauschale und der Umlagefähigkeit von Kategorien und Rechnungen, zurückgesetzte Zahlungen und berichtigte Abrechnungen.'
		);
		// #951 (Fachprüfung 951-1 F-2): also the change of the KI, the Zugangsschlüssel and the queries of AI programs
		expect(byTestId('audit-log-empty')?.textContent).toContain(
			'Dazu jeder Wechsel der KI, jeder erstellte, widerrufene oder abgelaufene Zugangsschlüssel für KI-Programme und jeder Abruf eines KI-Programms.'
		);
		// #1529 (Fachprüfung 1529-1 V-2): the user management and the user of each entry
		expect(byTestId('audit-log-empty')?.textContent).toContain(
			'Auch jeder Export aller Daten und jede Änderung an den Benutzern stehen hier. Bei den Einträgen steht, welcher Benutzer sich angemeldet, etwas geändert oder die Daten exportiert hat.'
		);
		expect(byTestId('audit-log-list')).toBeNull();
	});

	// Fachprüfung V-2: die Bestätigung nennt den Eintrag und sagt, dass die Änderung selbst bleibt
	it('fragt vor dem Löschen mit dem Eintrag und der Folge', () => {
		show(AuditLogPage, { data: { entries: [entry] }, form: null } as never);

		click('audit-entry-delete-button');

		// Personas Weber P-1/P-2, Helga P-1/P-2: mit Zeitpunkt, und eine Anmeldung ist keine Änderung
		expect(byTestId('audit-entry-delete-message')?.textContent).toBe(
			'Der Eintrag vom 17.10.2026, 14:05 wird endgültig aus dem Protokoll gelöscht: Anmeldung mit Google. Gelöscht wird nur der Eintrag, nicht was er festhält. Das lässt sich nicht rückgängig machen.'
		);
	});

	// Persona Sven P-1: gleichlautende Einträge unterscheidet nur ihr Zeitpunkt
	it('nennt den Zeitpunkt im Namen des Löschknopfs', () => {
		show(AuditLogPage, { data: { entries: [entry] }, form: null } as never);

		expect(byTestId('audit-entry-delete-button')?.getAttribute('aria-label')).toBe(
			'Eintrag vom 17.10.2026, 14:05 löschen: Anmeldung mit Google'
		);
	});

	it('nennt im Dialog, warum das Löschen nicht gelang', () => {
		show(AuditLogPage, {
			data: { entries: [entry] },
			form: { error: 'Der Eintrag konnte nicht gelöscht werden.' }
		} as never);

		click('audit-entry-delete-button');

		// Code-Review C-8: Titel und Text sagen nicht zweimal dasselbe
		expect(byTestId('form-error')?.textContent).toContain('Eintrag nicht gelöscht');
		expect(byTestId('form-error')?.textContent).toContain(
			'Der Eintrag konnte nicht gelöscht werden.'
		);
	});
});
