/**
 * #1516: which credits of a bank statement Dwello proposes as payments of a statement, by its QR reference (fach-review
 * 1516-1, rules R1 to R7)
 */
import { describe, expect, it } from 'bun:test';
import type { Booking } from '../services/camt';
import { matchBookings } from '../services/payment-match';
import { statementQRReference } from '../services/qr-bill.service';

const today = '2025-06-30';
const S1 = '0b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b';
const R1 = statementQRReference(S1);
const statement = (changes: Partial<Parameters<typeof matchBookings>[1][number]> = {}) => ({
	id: S1,
	status: 'sent',
	balance: '442.90',
	paidAmount: null,
	payments: [],
	periodEnd: '2024-12-31',
	statementDate: '2025-03-01',
	...changes
});
const credit = (changes: Partial<Booking> = {}): Booking => ({
	id: 'B-1',
	credit: true,
	currency: 'CHF',
	amount: '442.90',
	bookingDate: '2025-03-10',
	reference: R1,
	batch: false,
	payer: null,
	text: null,
	...changes
});
const match = (bookings: Booking[], statements = [statement()]) =>
	matchBookings(bookings, statements, today);
const proposed = (result: ReturnType<typeof match>) =>
	result.proposals.map((p) => [p.booking.id, p.statement.id, p.booking.amount, p.rest]);

describe('Zuordnung der Gutschriften eines Bankauszugs', () => {
	it('schlägt eine Gutschrift mit der QR-Referenz einer versendeten Abrechnung als Zahlung des offenen Betrags vor', () => {
		const result = match([credit()]);
		expect(proposed(result)).toEqual([['B-1', S1, '442.90', '0.00']]);
		expect(result.unassigned).toBe(0);
	});

	it('schlägt eine kleinere Gutschrift als Teilzahlung mit dem Rest vor, auch auf einer überfälligen Abrechnung nach einer Teilzahlung', () => {
		const result = match([credit({ amount: '100.00' })], [statement({ status: 'overdue', paidAmount: '42.90', payments: [{ date: '2025-03-05', amount: '42.90' }] })]);
		expect(proposed(result)).toEqual([['B-1', S1, '100.00', '300.00']]);
	});

	it('zieht mehrere Gutschriften derselben Abrechnung nach Buchungsdatum ab und zählt die über den Rest als nicht zugeordnet', () => {
		const result = match([
			credit({ id: 'B-3', amount: '400.00', bookingDate: '2025-03-20' }),
			credit({ id: 'B-2', amount: '400.00', bookingDate: '2025-03-12' }),
			credit({ id: 'B-4', amount: '42.90', bookingDate: '2025-03-25' })
		]);
		expect(proposed(result)).toEqual([
			['B-2', S1, '400.00', '42.90'],
			['B-4', S1, '42.90', '0.00']
		]);
		expect(result.unassigned).toBe(1);
	});

	it.each([
		['ohne QR-Referenz', credit({ reference: null }), [statement()]],
		['mit einer QR-Referenz, die zu keiner Abrechnung gehört', credit({ reference: statementQRReference('9b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b') }), [statement()]],
		['über dem offenen Betrag', credit({ amount: '442.95' }), [statement()]],
		['für einen Entwurf', credit(), [statement({ status: 'draft' })]],
		['für eine bezahlte Abrechnung', credit(), [statement({ status: 'paid' })]],
		['für eine ersetzte Abrechnung', credit(), [statement({ status: 'replaced' })]],
		['für eine Rückerstattung', credit(), [statement({ balance: '-20.00' })]],
		['gebucht vor dem Ende der Abrechnungsperiode', credit({ bookingDate: '2024-12-30' }), [statement()]],
		['gebucht nach heute', credit({ bookingDate: '2025-07-01' }), [statement()]],
		['schon von Hand mit gleichem Datum und Betrag festgehalten', credit({ amount: '100.00' }), [statement({ paidAmount: '100.00', payments: [{ date: '2025-03-10', amount: '100.00' }] })]],
		['als Sammelgutschrift ohne Einzelbuchungen', credit({ batch: true }), [statement()]],
		['ohne lesbaren Betrag (fach-review 1516-2 V-9)', credit({ amount: '0.00' }), [statement()]]
	])('zählt eine Gutschrift %s als nicht zugeordnet', (_, booking, statements) => {
		const result = match([booking], statements);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned).toBe(1);
	});

	it('übergeht Belastungen und Gutschriften in anderer Währung, ohne sie zu zählen', () => {
		const result = match([credit({ credit: false }), credit({ currency: 'EUR' })]);
		expect(result).toEqual({ proposals: [], imported: [], unassigned: 0, batch: false });
	});

	it('meldet eine Sammelgutschrift ohne Einzelbuchungen', () => {
		expect(match([credit({ batch: true })]).batch).toBe(true);
	});

	it('nennt eine schon übernommene Gutschrift mit derselben Bankreferenz, auch auf der danach bezahlten Abrechnung, und schlägt sie nicht noch einmal vor', () => {
		const paid = statement({ status: 'paid', paidAmount: '442.90', payments: [{ date: '2025-03-10', amount: '442.90', bankRef: 'B-1' }] });
		const result = match([credit()], [paid]);
		expect(result.imported.map((i) => [i.booking.id, i.statement.id])).toEqual([['B-1', S1]]);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned).toBe(0);
	});

	it('nimmt dieselbe Gutschrift aus zwei Dateien eines Uploads nur einmal', () => {
		const result = match([credit({ amount: '100.00' }), credit({ amount: '100.00' })]);
		expect(proposed(result)).toEqual([['B-1', S1, '100.00', '342.90']]);
		expect(result.unassigned).toBe(0);
	});

	// code review 1516-1 C-1, fach-review 1516-2 V-11: a camt.053 and a camt.054 of the same days with other bank references
	it('schlägt dieselbe Zahlung aus zwei Dateien mit anderer Bankreferenz nur einmal vor', () => {
		const result = match([credit({ id: 'B-053', amount: '100.00' }), credit({ id: 'B-054', amount: '100.00' })]);
		expect(proposed(result)).toEqual([['B-053', S1, '100.00', '342.90']]);
		expect(result.unassigned).toBe(1);
	});

	// fach-review 1516-2 V-10, code review 1516-1 C-4
	it('nennt eine Gutschrift als bereits übernommen, wenn eine Zahlung aus einem früheren Bankauszug Datum und Betrag hat', () => {
		const earlier = statement({ paidAmount: '100.00', payments: [{ date: '2025-03-10', amount: '100.00', bankRef: 'B-053' }] });
		const result = match([credit({ id: 'B-054', amount: '100.00' })], [earlier]);
		expect(result.imported.map((i) => i.booking.id)).toEqual(['B-054']);
		expect(result.unassigned).toBe(0);
	});

	it('nennt eine Gutschrift vor dem Abrechnungsdatum', () => {
		expect(match([credit({ bookingDate: '2025-02-01' })]).proposals[0].early).toBe(true);
		expect(match([credit()]).proposals[0].early).toBe(false);
	});
});
