/**
 * #1517: what the Liegenschaftsverwalter can do with a credit Dwello did not assign (fach-review 1517-1 V-1, V-4)
 */
import { describe, expect, it } from 'bun:test';
import type { Booking } from '../services/camt';
import { choose, optionsOf, stillOpen, takenProposals } from '../services/payment-choice';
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

// #1517: what the Liegenschaftsverwalter can do with a credit not assigned
describe('Zuordnen von Hand', () => {
	const S2 = '1b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b';
	const other = credit({ id: 'B-9', reference: null, payer: 'Max Muster', amount: '100.00' });
	const optionsIn = (result: ReturnType<typeof match>, statements = [statement()]) => optionsOf(result.unassigned[0], statements, result.rests, today);
	const options = (result: ReturnType<typeof match>, statements = [statement()]) => optionsIn(result, statements).map((o) => [o.kind, o.statement.id, o.rest]);

	it('bietet jede offene Abrechnung an, auf der die Gutschrift als Zahlung Platz hat, mit dem Rest nach den Vorschlägen', () => {
		const three = [statement(), statement({ id: S2, balance: '50.00' }), statement({ id: '2b3c9a1e-5f42-4d2b-9a77-3c1d2e4f5a6b', status: 'paid' })];
		expect(options(match([credit({ amount: '400.00' }), other], three), three)).toEqual([]);
		const two = [statement(), statement({ id: S2, balance: '150.00', periodEnd: '2025-06-01' })];
		expect(options(match([other], two), two)).toEqual([['statement', S1, '442.90']]);
	});

	it('bietet bei einer Überzahlung auf die QR-Referenz an, den offenen Betrag festzuhalten, mit dem zu viel bezahlten Betrag im Grund', () => {
		const result = match([credit({ amount: '500.00' })]);
		expect(result.unassigned[0].reason).toEqual({ code: 'above_rest', statement: expect.objectContaining({ id: S1 }), rest: '442.90', excess: '57.10' });
		expect(options(result)).toEqual([['rest', S1, '442.90']]);
	});

	it('bietet bei einer Überzahlung mit dem Namen des Mieters an, den offenen Betrag festzuhalten', () => {
		expect(options(match([credit({ reference: null, payer: 'Eva Frei', amount: '500.00' })]))).toEqual([['rest', S1, '442.90']]);
	});

	// Gemini review of #1592: the open amount after all proposals, also those booked after the overpayment
	it('bietet bei einer Überzahlung den offenen Betrag nach allen Vorschlägen an', () => {
		const result = match([credit({ amount: '500.00' }), credit({ id: 'B-2', amount: '400.00', bookingDate: '2025-03-12' })]);
		expect(options(result)).toEqual([['rest', S1, '42.90']]);
		expect(optionsIn(result)[0].amount).toBe('42.90');
	});

	it('bietet keinen offenen Betrag an, den ein Vorschlag schon ganz deckt', () => {
		const rent = credit({ id: 'B-7', reference: null, payer: 'Eva Frei', amount: '1850.00', bookingDate: '2025-03-12' });
		const result = match([credit(), rent]);
		expect(result.unassigned.map((u) => u.reason.code)).toEqual(['paid_in_file_by_name']);
		expect(options(result)).toEqual([]);
		const twice = match([credit(), credit({ id: 'B-2', bookingDate: '2025-03-11' })]);
		expect(twice.unassigned.map((u) => u.reason.code)).toEqual(['paid_in_file']);
		expect(options(twice)).toEqual([]);
	});

	const choosing = (bookings: Booking[], choices: Record<string, string>) => {
		const statements = [{ ...statement(), statementNumber: 'NK-2024-0001' }];
		const result = matchBookings(bookings, statements, today);
		const credits = result.unassigned.map((credit) => ({ ...credit, options: optionsOf(credit, statements, result.rests, today) }));
		return choose(credits, choices);
	};

	it('hält eine gewählte Abrechnung mit dem Betrag der Gutschrift fest, bei einer Überzahlung mit dem offenen Betrag, und übergeht «Später entscheiden»', () => {
		const over = credit({ id: 'B-2', amount: '500.00', bookingDate: '2025-03-11' });
		const result = choosing([other, over], { 'B-9': 'ignore', 'B-2': `rest:${S1}` });
		expect(result.assigned.map((a) => [a.booking.id, a.statement.id, a.amount])).toEqual([['B-2', S1, '442.90']]);
		expect(result.ignored.map((b) => b.id)).toEqual(['B-9']);
		expect(choosing([other], { 'B-9': 'S-unknown' })).toEqual({ assigned: [], ignored: [] });
	});

	it('weist Zuordnungen ab, die zusammen mehr als den offenen Betrag einer Abrechnung ergeben', () => {
		const second = credit({ id: 'B-8', reference: null, payer: 'Max Muster', amount: '400.00' });
		expect(() => choosing([other, second], { 'B-9': S1, 'B-8': S1 })).toThrow(
			expect.objectContaining({ code: 'BANK_STATEMENT_ASSIGN_TOO_MUCH', params: { number: 'NK-2024-0001', rest: 'CHF 442.90' } })
		);
	});
});

// #1590: a proposal left for «Später entscheiden» is not recorded, and what it would have paid is open again (fach-review 1590-1 V-2)
describe('Vorschläge für später offen lassen', () => {
	const result = matchBookings(
		[credit({ id: 'B-1', amount: '200.00' }), credit({ id: 'B-2', amount: '242.90', bookingDate: '2025-03-11' })],
		[statement()],
		today
	);
	const proposed = result.proposals.map(({ booking, statement }) => ({ booking, statement }));

	it('übernimmt jeden Vorschlag ausser dem, den der Liegenschaftsverwalter für später offen lässt, und gibt dessen Betrag zurück', () => {
		expect(takenProposals(proposed, {}).taken.map((p) => p.booking.id)).toEqual(['B-1', 'B-2']);
		const { taken, back } = takenProposals(proposed, { 'B-2': 'later', 'B-9': 'later' });
		expect(taken.map((p) => p.booking.id)).toEqual(['B-1']);
		expect([...back]).toEqual([[S1, 242.9]]);
	});

	it('meldet eine Abrechnung als offen, deren zweiter Vorschlag offen bleibt', () => {
		expect(stillOpen([], result.rests, proposed)).toBe(false);
		const { taken, back } = takenProposals(proposed, { 'B-2': 'later' });
		expect(stillOpen([], result.rests, taken, back)).toBe(true);
	});

	it('lässt Zuordnungen bis zum Betrag zu, den ein offener Vorschlag freigibt', () => {
		const stmt = { id: S1, statementNumber: 'NK-2024-0001' };
		const option = { value: S1, kind: 'statement' as const, statement: stmt, rest: '100.00', amount: '100.00' };
		const credits = ['B-8', 'B-9'].map((id) => ({ booking: credit({ id, amount: '100.00' }), options: [option] }));
		const both = { 'B-8': S1, 'B-9': S1 };
		expect(() => choose(credits, both)).toThrow();
		expect(choose(credits, both, new Map([[S1, 100]])).assigned).toHaveLength(2);
		// the refusal names the open amount including what the left-out proposal frees (Gemini review of #1596)
		const three = [...credits, { booking: credit({ id: 'B-7', amount: '100.00' }), options: [option] }];
		expect(() => choose(three, { ...both, 'B-7': S1 }, new Map([[S1, 100]]))).toThrow(
			expect.objectContaining({ params: { number: 'NK-2024-0001', rest: 'CHF 200.00' } })
		);
	});
});
