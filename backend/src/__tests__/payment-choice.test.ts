/**
 * #1517: what the Liegenschaftsverwalter can do with a credit Dwello did not assign (fach-review 1517-1 V-1, V-4)
 */
import { describe, expect, it } from 'bun:test';
import type { Booking } from '../services/camt';
import { choose, optionsOf } from '../services/payment-choice';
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

