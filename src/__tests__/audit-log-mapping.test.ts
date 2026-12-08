import { describe, expect, it } from 'vitest';
import { toAuditEntries } from '../lib/server/audit-log';
// What GET /api/v1/audit-log answers, checked against the real API (backend/src/__tests__/api-contracts.pg.test.ts)
import auditLog from '../../tests/contracts/audit-log.json';

type Sample = (typeof auditLog.data)[number];
const textOf = (entry: Sample, details: object) =>
	toAuditEntries([{ ...entry, details: { ...entry.details, ...details } }])[0].text;
const [login, fee, category, invoice, reset] = auditLog.data;

// Protokoll (#357): jeder Eintrag nennt Zeitpunkt (Schweizer Zeit) und was sich geändert hat, in der Sprache der Oberfläche
describe('Protokoll aus dem Backend', () => {
	const entries = toAuditEntries(auditLog.data);

	it('nennt jeden Eintrag mit Datum und Uhrzeit in der Schweiz', () => {
		expect(entries[0]).toEqual({
			id: 'a1',
			when: '17.10.2026, 14:05',
			text: 'Anmeldung mit Google',
			user: 'Benutzer: verwalter@example.com'
		});
	});

	// #576: a sign-in with a Konto mit Passwort names no provider
	it('nennt eine Anmeldung mit Passwort', () => {
		expect(textOf(login, { provider: 'local' })).toBe('Anmeldung mit Passwort');
	});

	// #496 (Fachreview 496-1 F-4): the export of all data, only with its date and time
	it('nennt einen Export aller Daten', () => {
		expect(toAuditEntries([{ ...login, action: 'data_exported', details: {} }])[0].text).toBe(
			'Alle Daten exportiert'
		);
	});

	it('nennt, was sich geändert hat', () => {
		expect(entries.map((entry) => entry.text)).toEqual([
			'Anmeldung mit Google',
			'Vorgeschlagene Verwaltungspauschale von 3 % auf 4.5 % geändert',
			'Kategorie «Gartenpflege»: von umlagefähig auf nicht umlagefähig geändert; 2 Rechnungen sind damit nicht mehr umlagefähig',
			'Rechnung «Treppenhausreinigung» von Hauswart Meier vom 31.03.2026 über CHF\u00a0450.00 (Lindenhof): als nicht umlagefähig markiert',
			'Zahlung vom 02.03.2026 über CHF\u00a0442.90 zur Abrechnung NK-2025-0001 zurückgesetzt',
			'Abrechnung NK-2025-0002 durch eine berichtigte Abrechnung ersetzt'
		]);
	});

	it('nennt die Gegenrichtung: wieder umlagefähig', () => {
		// Persona Anna P-2 (Runde 2: verständlicher): die Rechnungen, die mit der Kategorie nicht umlagefähig wurden, kommen nicht zurück
		expect(textOf(category, { allocable: true, invoices: undefined })).toBe(
			'Kategorie «Gartenpflege»: von nicht umlagefähig auf umlagefähig geändert; nicht umlagefähige Rechnungen der Kategorie bleiben nicht umlagefähig'
		);
		expect(textOf(invoice, { allocable: true })).toBe(
			'Rechnung «Treppenhausreinigung» von Hauswart Meier vom 31.03.2026 über CHF\u00a0450.00 (Lindenhof): wieder als umlagefähig markiert'
		);
	});

	it('nennt eine einzelne oder keine Rechnung der Kategorie', () => {
		expect(textOf(category, { invoices: 1 })).toBe(
			'Kategorie «Gartenpflege»: von umlagefähig auf nicht umlagefähig geändert; 1 Rechnung ist damit nicht mehr umlagefähig'
		);
		expect(textOf(category, { invoices: 0 })).toBe(
			'Kategorie «Gartenpflege»: von umlagefähig auf nicht umlagefähig geändert'
		);
	});

	it('nennt die Anmeldung mit Microsoft', () => {
		expect(textOf(login, { provider: 'microsoft' })).toBe('Anmeldung mit Microsoft');
	});

	// Fachprüfung V-5: 0 % heisst keine Verwaltungspauschale; sie steht wie jeder andere Satz
	it('nennt 0 % als Satz', () => {
		expect(textOf(fee, { from: '0', to: '3' })).toBe(
			'Vorgeschlagene Verwaltungspauschale von 0 % auf 3 % geändert'
		);
	});

	// Fachprüfung V-15: über die API gespeichert, «3.50» wie die Einstellungen ihn zeigen
	it('nennt den Satz ohne nachgestellte Nullen', () => {
		expect(textOf(fee, { from: '3.50', to: '4.0' })).toBe(
			'Vorgeschlagene Verwaltungspauschale von 3.5 % auf 4 % geändert'
		);
	});

	// #999 (Fachreview 999-1 V-5): eine Rückerstattung ohne Vorzeichen; vor #999 ohne Betrag festgehalten
	it('nennt eine zurückgesetzte Rückerstattung ohne Vorzeichen und eine Zahlung ohne Betrag mit dem Datum allein', () => {
		expect(textOf(reset, { paidAmount: '-120.00' })).toBe(
			'Zahlung vom 02.03.2026 über CHF\u00a0120.00 zur Abrechnung NK-2025-0001 zurückgesetzt'
		);
		expect(textOf(reset, { paidAmount: undefined })).toBe(
			'Zahlung vom 02.03.2026 zur Abrechnung NK-2025-0001 zurückgesetzt'
		);
	});

	// Fachprüfung V-3: eine früher erfasste Zahlung ohne Datum
	it('nennt eine zurückgesetzte Zahlung ohne Datum', () => {
		expect(textOf(reset, { paidDate: null, paidAmount: undefined })).toBe(
			'Zahlung zur Abrechnung NK-2025-0001 zurückgesetzt'
		);
	});
});

// #580 (Fachreview 580 F-4): an wen bis wann Rechnungen gingen, bleibt für die Auskunft nach Art. 25 DSG nachvollziehbar
describe('Wechsel der KI im Protokoll', () => {
	const kiText = (details: object) =>
		textOf({ ...login, action: 'ki_setting_changed' }, details as never);

	it('nennt den gewählten Anbieter mit Land', () => {
		expect(kiText({ mode: 'provider', provider: 'Muster KI AG', country: 'Deutschland' })).toBe(
			'KI gewählt: Muster KI AG (Deutschland)'
		);
	});

	it('nennt die lokale KI und keine KI', () => {
		expect(kiText({ mode: 'local' })).toBe('KI gewählt: Lokale KI');
		expect(kiText({ mode: 'none' })).toBe('KI gewählt: Keine KI');
	});
});

// #817: Zugangsschlüssel für KI-Programme; ein Abruf nennt die Art der Daten, nie Inhalte (Fachprüfung 817-1 V-4)
describe('Zugangsschlüssel im Protokoll', () => {
	const keyText = (action: string, details: object) => textOf({ ...login, action }, details as never);

	it('nennt Erstellen, Widerrufen und Ablauf mit dem Namen des Schlüssels', () => {
		expect(keyText('access_key_created', { name: 'Claude Desktop Büro' })).toBe('Zugangsschlüssel «Claude Desktop Büro» erstellt');
		expect(keyText('access_key_revoked', { name: 'Claude Desktop Büro' })).toBe('Zugangsschlüssel «Claude Desktop Büro» widerrufen');
		expect(keyText('access_key_expired', { name: 'Claude Desktop Büro' })).toBe('Zugangsschlüssel «Claude Desktop Büro» abgelaufen');
	});

	it('nennt einen Abruf mit der Art der Daten und dem Namen des Schlüssels', () => {
		expect(keyText('mcp_call', { tool: 'tenants', name: 'Claude Desktop Büro' })).toBe(
			'KI-Programm mit Zugangsschlüssel «Claude Desktop Büro»: Mieter abgefragt'
		);
		expect(keyText('mcp_call', { tool: 'overview', name: 'Büro' })).toBe('KI-Programm mit Zugangsschlüssel «Büro»: Übersicht abgefragt');
	});
});

// #1529: jeder Eintrag nennt den Benutzer, der sich angemeldet oder etwas geändert hat
describe('Benutzer im Protokoll', () => {
	const userOf = (action: string, user: string | null) => toAuditEntries([{ ...login, action, user }])[0].user;

	it('nennt die E-Mail-Adresse des Benutzers', () => {
		expect(userOf('login', 'anna@example.ch')).toBe('Benutzer: anna@example.ch');
	});

	// Entscheid des Product Owners 2026-12-08 (Fachprüfung 1529-1 V-6)
	it('sagt bei einem älteren Eintrag ohne Benutzer, dass keiner erfasst ist', () => {
		expect(userOf('login', null)).toBe('Benutzer: nicht erfasst (älterer Eintrag)');
	});

	it('nennt keinen Benutzer, wo Dwello selbst den Eintrag schreibt', () => {
		expect(userOf('access_key_expired', null)).toBe('');
		expect(toAuditEntries([{ ...login, action: 'mcp_call', user: null, details: { tool: 'tenants', name: 'Büro' } }])[0].user).toBe('');
	});
});

// #1529: Hinzufügen, Ändern, Deaktivieren, wieder Aktivieren und Entfernen eines Benutzers (Wortlaut Fachprüfung 1529-1)
describe('Benutzerverwaltung im Protokoll', () => {
	const userText = (action: string, details: object) => textOf({ ...login, action }, details as never);

	it('nennt den Benutzer mit seiner Rolle in der Sprache der Oberfläche', () => {
		expect(userText('user_added', { email: 'anna@example.ch', role: 'manager' })).toBe('Benutzer «anna@example.ch» mit der Rolle «Verwalter» hinzugefügt');
		expect(userText('user_role_changed', { email: 'anna@example.ch', from: 'manager', to: 'viewer' })).toBe(
			'Benutzer «anna@example.ch»: Rolle von «Verwalter» auf «Betrachter» geändert'
		);
		expect(userText('user_deactivated', { email: 'anna@example.ch', role: 'viewer' })).toBe('Benutzer «anna@example.ch» deaktiviert');
		expect(userText('user_reactivated', { email: 'anna@example.ch', role: 'viewer' })).toBe('Benutzer «anna@example.ch» wieder aktiviert');
		expect(userText('user_removed', { email: 'anna@example.ch', role: 'viewer' })).toBe('Benutzer «anna@example.ch» entfernt');
	});

	// Fachprüfung 1529-1 V-1: Benutzer, die Dwello selbst einträgt
	it('nennt Benutzer, die Dwello bei der ersten Anmeldung oder der Einrichtung einträgt', () => {
		expect(userText('user_added_sign_in', { email: 'anna@example.ch', role: 'administrator' })).toBe(
			'Benutzer «anna@example.ch» bei der ersten Anmeldung mit der Rolle «Administrator» eingetragen'
		);
		expect(userText('user_added_setup', { email: 'anna@example.ch', role: 'administrator' })).toBe(
			'Benutzer «anna@example.ch» bei der Einrichtung mit der Rolle «Administrator» eingetragen'
		);
	});
});
