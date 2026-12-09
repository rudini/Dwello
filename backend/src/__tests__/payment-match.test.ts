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
	firstName: 'Eva',
	lastName: 'Frei',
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
		expect(result.unassigned).toEqual([]);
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
		expect(result.unassigned.length).toBe(1);
	});

	// #1517 (fach-review 1517-1 V-3): each with the reason the review names
	it.each([
		['ohne QR-Referenz', credit({ reference: null }), [statement()], 'none'],
		['mit einer QR-Referenz, die zu keiner Abrechnung gehört', credit({ reference: statementQRReference('9b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b') }), [statement()], 'unknown_reference'],
		['über dem offenen Betrag', credit({ amount: '442.95' }), [statement()], 'above_rest'],
		['für einen Entwurf', credit(), [statement({ status: 'draft' })], 'not_open'],
		['für eine bezahlte Abrechnung', credit(), [statement({ status: 'paid' })], 'paid'],
		['für eine erledigte Abrechnung', credit(), [statement({ status: 'settled' })], 'paid'],
		['für eine ersetzte Abrechnung', credit(), [statement({ status: 'replaced' })], 'replaced'],
		['für eine Rückerstattung', credit(), [statement({ balance: '-20.00' })], 'not_open'],
		['gebucht vor dem Ende der Abrechnungsperiode', credit({ bookingDate: '2024-12-30' }), [statement()], 'before_period_end'],
		['gebucht nach heute', credit({ bookingDate: '2025-07-01' }), [statement()], 'future'],
		['schon von Hand mit gleichem Datum und Betrag festgehalten', credit({ amount: '100.00' }), [statement({ paidAmount: '100.00', payments: [{ date: '2025-03-10', amount: '100.00' }] })], 'recorded'],
		['als Sammelgutschrift ohne Einzelbuchungen', credit({ batch: true }), [statement()], 'batch'],
		['ohne lesbaren Betrag (fach-review 1516-2 V-9)', credit({ amount: '0.00' }), [statement()], 'none']
	])('zählt eine Gutschrift %s als nicht zugeordnet', (_, booking, statements, reason) => {
		const result = match([booking], statements);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned.map((u) => u.reason.code as string)).toEqual([reason]);
	});

	it('übergeht Belastungen und Gutschriften in anderer Währung, ohne sie zu zählen', () => {
		const result = match([credit({ credit: false }), credit({ currency: 'EUR' })]);
		expect(result).toMatchObject({ proposals: [], imported: [], unassigned: [], ignored: 0, batch: false });
	});

	it('meldet eine Sammelgutschrift ohne Einzelbuchungen', () => {
		expect(match([credit({ batch: true })]).batch).toBe(true);
	});

	it('nennt eine schon übernommene Gutschrift mit derselben Bankreferenz, auch auf der danach bezahlten Abrechnung, und schlägt sie nicht noch einmal vor', () => {
		const paid = statement({ status: 'paid', paidAmount: '442.90', payments: [{ date: '2025-03-10', amount: '442.90', bankRef: 'B-1' }] });
		const result = match([credit()], [paid]);
		expect(result.imported.map((i) => [i.booking.id, i.statement.id])).toEqual([['B-1', S1]]);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned).toEqual([]);
	});

	it('nimmt dieselbe Gutschrift aus zwei Dateien eines Uploads nur einmal', () => {
		const result = match([credit({ amount: '100.00' }), credit({ amount: '100.00' })]);
		expect(proposed(result)).toEqual([['B-1', S1, '100.00', '342.90']]);
		expect(result.unassigned).toEqual([]);
	});

	// code review 1516-1 C-1, fach-review 1516-2 V-11: a camt.053 and a camt.054 of the same days with other bank references
	it('schlägt dieselbe Zahlung aus zwei Dateien mit anderer Bankreferenz nur einmal vor', () => {
		const result = match([credit({ id: 'B-053', amount: '100.00' }), credit({ id: 'B-054', amount: '100.00' })]);
		expect(proposed(result)).toEqual([['B-053', S1, '100.00', '342.90']]);
		expect(result.unassigned.length).toBe(1);
	});

	// fach-review 1516-2 V-10, code review 1516-1 C-4
	it('nennt eine Gutschrift als bereits übernommen, wenn eine Zahlung aus einem früheren Bankauszug Datum und Betrag hat', () => {
		const earlier = statement({ paidAmount: '100.00', payments: [{ date: '2025-03-10', amount: '100.00', bankRef: 'B-053' }] });
		const result = match([credit({ id: 'B-054', amount: '100.00' })], [earlier]);
		expect(result.imported.map((i) => i.booking.id)).toEqual(['B-054']);
		expect(result.unassigned).toEqual([]);
	});

	it('nennt eine Gutschrift vor dem Abrechnungsdatum', () => {
		expect(match([credit({ bookingDate: '2025-02-01' })]).proposals[0].early).toBe(true);
		expect(match([credit()]).proposals[0].early).toBe(false);
	});

	it('nennt bei einer zweiten Gutschrift desselben Tages und Betrags im selben Bankauszug den Grund', () => {
		const result = match([credit({ id: 'B-053', amount: '100.00' }), credit({ id: 'B-054', amount: '100.00' })]);
		expect(result.unassigned.map((u) => u.reason.code)).toEqual(['twice_in_file']);
	});
});

// #1517 (fach-review 1517-1): credits without a matching QR reference, by amount and the payer's name
describe('Zuordnung ohne QR-Referenz', () => {
	const S2 = '1b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b';
	const byName = (changes: Partial<Booking> = {}) => credit({ reference: null, payer: 'Eva Frei', ...changes });

	it('schlägt eine Gutschrift mit dem offenen Betrag und dem Namen des Mieters vor', () => {
		const result = match([byName()]);
		expect(proposed(result)).toEqual([['B-1', S1, '442.90', '0.00']]);
		expect(result.proposals[0].byName).toBe(true);
		expect(match([credit()]).proposals[0].byName).toBe(false);
	});

	it('schlägt auch eine Gutschrift mit einer fremden QR-Referenz nach Betrag und Name vor', () => {
		expect(proposed(match([byName({ reference: statementQRReference(S2) })]))).toEqual([['B-1', S1, '442.90', '0.00']]);
	});

	it.each([
		['FREI EVA'],
		['Frau Eva Frei'],
		['Eva und Max Frei'],
		['Eva Frei-Müller'],
		['eva frei, bern']
	])('erkennt den Mieter im Auftraggeber «%s»', (payer) => {
		expect(match([byName({ payer })]).proposals.length).toBe(1);
	});

	it('vergleicht Umlaute, ae/oe/ue und Akzente gleich und nimmt vom Vornamen nur das erste Wort', () => {
		const muller = statement({ firstName: 'Zoë Anna', lastName: 'Müller-Brändli' });
		for (const payer of ['Zoe Mueller-Braendli', 'ZOË MULLER BRANDLI', 'Zoe Müller Brändli'])
			expect(match([byName({ payer })], [muller]).proposals.length).toBe(1);
	});

	it.each([['E. Frei'], ['Max Frei'], ['Eva Freiburg'], [null]])('erkennt den Mieter nicht im Auftraggeber «%s»', (payer) => {
		const result = match([byName({ payer })]);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned.map((u) => u.reason.code)).toEqual(['none']);
	});

	it('nennt eine Gutschrift mit dem Namen und einem anderen Betrag mit der Abrechnung und ihrem offenen Betrag', () => {
		const [unassigned] = match([byName({ amount: '1200.00' })]).unassigned;
		expect(unassigned.reason).toEqual({ code: 'other_amount', statement: expect.objectContaining({ id: S1 }), rest: '442.90', excess: '757.10' });
		expect(match([byName({ amount: '100.00' })]).unassigned[0].reason).not.toHaveProperty('excess');
	});

	// Gemini review of #1592: a refused credit booked before a proposed one names what stays open after all proposals
	it('nennt bei einer früher gebuchten Überzahlung den Rest nach den späteren Vorschlägen', () => {
		const over = credit({ id: 'B-1', amount: '500.00', bookingDate: '2025-03-10' });
		const part = match([over, credit({ id: 'B-2', amount: '400.00', bookingDate: '2025-03-12' })]);
		expect(part.unassigned.map((u) => [u.reason.code, u.reason.rest, u.reason.excess])).toEqual([['above_rest', '42.90', '457.10']]);
		const paid = match([over, credit({ id: 'B-2', bookingDate: '2025-03-12' })]);
		expect(paid.unassigned.map((u) => [u.reason.code, u.reason.rest, u.reason.excess])).toEqual([['paid_in_file', '0.00', undefined]]);
		const named = match([byName({ amount: '500.00' }), credit({ id: 'B-2', bookingDate: '2025-03-12' })]);
		expect(named.unassigned.map((u) => u.reason.code)).toEqual(['paid_in_file_by_name']);
	});

	it('nennt eine zweite Gutschrift auf eine im selben Bankauszug schon bezahlte Abrechnung als dort bezahlt (fach-review 1517-2 V-12)', () => {
		const second = credit({ id: 'B-2', bookingDate: '2025-03-11' });
		const byQR = match([credit(), second]).unassigned;
		expect(byQR.map((u) => [u.booking.id, u.reason.code, u.reason.rest])).toEqual([['B-2', 'paid_in_file', '0.00']]);
		const named = match([credit(), byName({ id: 'B-2', amount: '50.00', bookingDate: '2025-03-11' })]).unassigned;
		expect(named.map((u) => u.reason.code)).toEqual(['paid_in_file_by_name']);
	});

	it('ordnet eine Gutschrift, deren Betrag und Name zu zwei offenen Abrechnungen passen, nicht zu', () => {
		const result = match([byName()], [statement(), statement({ id: S2 })]);
		expect(result.proposals).toEqual([]);
		expect(result.unassigned.map((u) => u.reason.code)).toEqual(['several']);
	});

	it('nimmt eine Abrechnung mit dem Namen, aber einem anderen offenen Betrag nicht als zweite passende', () => {
		const result = match([byName()], [statement(), statement({ id: S2, balance: '100.00' })]);
		expect(proposed(result)).toEqual([['B-1', S1, '442.90', '0.00']]);
	});

	it('nennt eine schon von Hand zugeordnete Gutschrift ohne QR-Referenz als bereits übernommen', () => {
		const paid = statement({ paidAmount: '100.00', payments: [{ date: '2025-03-10', amount: '100.00', bankRef: 'B-1' }] });
		const result = match([credit({ reference: null, payer: 'Max Muster', amount: '100.00' })], [paid]);
		expect(result.imported.map((i) => [i.booking.id, i.statement.id])).toEqual([['B-1', S1]]);
		expect(result.unassigned).toEqual([]);
	});

	it('zählt eine früher ignorierte Gutschrift nur noch', () => {
		const result = matchBookings([byName({ id: 'B-2', amount: '80.00' }), byName()], [statement()], today, (booking) => booking.amount === '80.00');
		expect(result.ignored).toBe(1);
		expect(result.unassigned).toEqual([]);
		expect(result.proposals.length).toBe(1);
	});
});
