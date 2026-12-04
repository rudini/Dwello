/**
 * The bookings of a bank statement as Swiss banks deliver it (ISO 20022 camt.054 notification or camt.053 statement,
 * #1516): one per payment, a batch booking's single payments each on their own. The file is read, never stored
 */

import { CodedError } from './coded-error';

export interface Booking {
	id: string | null; // the bank's reference of the payment, to find it again in a later upload (fach-review 1516-1 R6)
	credit: boolean;
	currency: string;
	amount: string;
	bookingDate: string;
	reference: string | null; // the structured creditor reference (QR reference), without spaces
	batch: boolean; // a collective credit without its single payments (V-3)
}

// ponytail: camt is machine-written and flat enough for a few patterns; a real XML parser when a bank's file needs one
const tag = (name: string) => `<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>`;
const blocks = (xml: string, name: string) =>
	[...xml.matchAll(new RegExp(`${tag(name)}([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'g'))].map((match) => match[1]);
// the text at a path of elements, '' when one is missing
const at = (xml: string, ...path: string[]) => path.reduce((inner, name) => blocks(inner, name)[0] ?? '', xml);
// the text inside an element, also inside the one element it holds: <Sts>BOOK</Sts> or <Sts><Cd>BOOK</Cd></Sts>
const textAt = (xml: string, name: string) => at(xml, name).replace(/<[^>]*>/g, '').trim();
const amountIn = (xml: string) => /<(?:[\w-]+:)?Amt\s+Ccy="(\w+)"\s*>([\d.]+)</.exec(xml);

const notCamt = () => new CodedError('BANK_STATEMENT_NOT_CAMT', 'Not a camt.053 or camt.054 file');

// only booked ones: no pending booking, no reversal (R1)
const booked = (head: string) => ['', 'BOOK'].includes(textAt(head, 'Sts')) && at(head, 'RvslInd') !== 'true';

type Shared = Pick<Booking, 'credit' | 'bookingDate' | 'batch'>;

// a payment's own bank reference first, else the entry's (R6)
function bookingOf(payment: string, entryId: string | null, entryAmount: RegExpExecArray, shared: Shared): Booking {
	const [, currency, amount] = amountIn(payment) ?? entryAmount;
	const reference = at(payment, 'CdtrRefInf', 'Ref').replace(/\s/g, '');
	return { id: at(payment, 'Refs', 'AcctSvcrRef') || entryId, currency, amount, reference: reference || null, ...shared };
}

// one booking per payment of an entry: a batch booking's single payments each on their own, numbered by their place
function bookingsOfEntry(entry: string): Booking[] {
	const head = entry.split(new RegExp(tag('NtryDtls')))[0];
	if (!booked(head)) return [];
	const entryAmount = amountIn(head);
	if (!entryAmount) throw notCamt();
	const entryId = at(head, 'AcctSvcrRef') || null;
	const payments = blocks(entry, 'TxDtls');
	const single = payments.length <= 1;
	const shared = {
		credit: at(head, 'CdtDbtInd') === 'CRDT',
		bookingDate: textAt(head, 'BookgDt').slice(0, 10), // a day (Dt) or a moment (DtTm)
		batch: single && Number(at(entry, 'Btch', 'NbOfTxs')) > 1 // a collective credit without its single payments (V-3)
	};
	if (single) return [bookingOf(payments[0] ?? '', entryId, entryAmount, shared)];
	return payments.map((payment, index) => bookingOf(payment, entryId && `${entryId}#${index + 1}`, entryAmount, shared));
}

export function bookingsOf(xml: string): Booking[] {
	if (!/urn:iso:std:iso:20022:tech:xsd:camt\.05[34]\./.test(xml) || !/<\/(?:[\w-]+:)?Document>\s*$/.test(xml))
		throw notCamt();
	return blocks(xml, 'Ntry').flatMap(bookingsOfEntry);
}
