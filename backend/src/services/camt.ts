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
	payer: string | null; // the name of who paid, as the bank gives it (#1517)
	text: string | null; // the payer's message (unstructured), else the bank's note on the entry
}

// ponytail: camt is machine-written and flat enough for a few patterns; a real XML parser when a bank's file needs one
// one pass from each start tag to its first end tag, as `<x>([\s\S]*?)</x>` matches, but without searching the rest of
// the file again for a start tag that has none (security audit): no later one has one either
const tag = (name: string) => `<(?:[\\w-]+:)?${name}(?:\\s[^<>]{0,500})?>`;
const blocks = (xml: string, name: string) => {
	const start = new RegExp(tag(name), 'g');
	const end = new RegExp(`</(?:[\\w-]+:)?${name}>`, 'g');
	const found: string[] = [];
	while (start.exec(xml)) {
		end.lastIndex = start.lastIndex;
		const closed = end.exec(xml);
		if (!closed) break;
		found.push(xml.slice(start.lastIndex, closed.index));
		start.lastIndex = end.lastIndex;
	}
	return found;
};
// the text at a path of elements, '' when one is missing
const at = (xml: string, ...path: string[]) => path.reduce((inner, name) => blocks(inner, name)[0] ?? '', xml);
// the text inside an element, also inside the one element it holds: <Sts>BOOK</Sts> or <Sts><Cd>BOOK</Cd></Sts>
const textAt = (xml: string, name: string) => (/^\s*(?:<[^>]*>\s*)*([^<]*)/.exec(at(xml, name))?.[1] ?? '').trim();
const unescape = (text: string) =>
	text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[name]!);
// a text of the bank or the payer, its entities read, spaces collapsed; null when there is none (#1517)
const plain = (text: string) => unescape(text.replace(/\s+/g, ' ').trim()) || null;
const amountIn = (xml: string) => /<(?:[\w-]+:)?Amt\s+Ccy="(\w+)"\s*>([\d.]+)</.exec(xml);

const notCamt = () => new CodedError('BANK_STATEMENT_NOT_CAMT', 'Not a camt.053 or camt.054 file');

// only booked ones: no pending booking, no reversal (R1)
const booked = (head: string) => ['', 'BOOK'].includes(textAt(head, 'Sts')) && !['true', '1'].includes(textAt(head, 'RvslInd'));

type Shared = Pick<Booking, 'credit' | 'bookingDate' | 'batch'> & { note: string };

// the credited amount: the payment's own (it comes before the instructed amount and the charges), else the transaction
// amount in its details, else the fallback (fach-review 1516-2 V-9)
// a payment's own elements: its references, amount and sign come first; the parts after them (amount details, charges,
// interest, parties, remittance …) have amounts and signs of their own (code review 1516-2 C-7, fach-review 1516-3 V-16)
const OWN_END = /<(?:[\w-]+:)?(?:AmtDtls|Avlbty|BkTxCd|Chrgs|Intrst|RltdPties|RltdAgts|LclInstrm|Purp|RltdRmtInf|RmtInf|RltdDts|RltdPric|RltdQties|FinInstrmId|Tax|RtrInf|CorpActn|SfkpgAcct|CshDpst|CardTx|AddtlTxInf|SplmtryData)[\s>]/;
const own = (payment: string) => payment.split(OWN_END)[0];
const ownAmount = (payment: string) => amountIn(own(payment)) ?? amountIn(at(payment, 'AmtDtls', 'TxAmt'));

// a payment's own bank reference first, else the entry's (R6); credit or debit its own, else the entry's (V-13)
function bookingOf(payment: string, entryId: string | null, fallback: string[], shared: Shared): Booking {
	const [, currency, amount] = ownAmount(payment) ?? fallback;
	const reference = at(payment, 'CdtrRefInf', 'Ref').replace(/\s/g, '');
	const sign = at(own(payment), 'CdtDbtInd'); // code review 1516-2 C-7
	const credit = sign ? sign === 'CRDT' : shared.credit;
	const { note, ...common } = shared;
	// the debtor's name: <Dbtr><Nm> (camt.054.001.04) or <Dbtr><Pty><Nm>
	const payer = plain(textAt(at(payment, 'RltdPties', 'Dbtr'), 'Nm'));
	const text = plain(blocks(at(payment, 'RmtInf'), 'Ustrd').join(' ')) ?? plain(note);
	return { id: at(payment, 'Refs', 'AcctSvcrRef') || entryId, currency, amount, reference: reference || null, ...common, credit, payer, text };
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
		batch: single && Number(at(entry, 'Btch', 'NbOfTxs')) > 1, // a collective credit without its single payments (V-3)
		note: at(entry, 'AddtlNtryInf') // after the entry's details
	};
	if (single) return [bookingOf(payments[0] ?? '', entryId, entryAmount, shared)];
	// a batch booking's amount is no single payment's: one without its own counts as no amount
	const none = ['', entryAmount[1], '0.00'];
	return payments.map((payment, index) => bookingOf(payment, entryId && `${entryId}#${index + 1}`, none, shared));
}

export function bookingsOf(xml: string): Booking[] {
	if (!/urn:iso:std:iso:20022:tech:xsd:camt\.05[34]\./.test(xml) || !/<\/(?:[\w-]+:)?Document>\s*$/.test(xml))
		throw notCamt();
	return blocks(xml, 'Ntry').flatMap(bookingsOfEntry);
}
