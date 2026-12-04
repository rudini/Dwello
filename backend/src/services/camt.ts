/**
 * The bookings of a bank statement as Swiss banks deliver it (ISO 20022 camt.054 notification or camt.053 statement,
 * #1516): one per payment, a batch booking's single payments each on their own. The file is read, never stored
 */

import { CodedError } from './coded-error';

export interface Booking {
	id: string; // the bank's reference of the payment, to find it again in a later upload
	credit: boolean;
	currency: string;
	amount: string;
	bookingDate: string;
	reference: string | null; // the structured creditor reference (QR reference), without spaces
}

// ponytail: camt is machine-written and flat enough for a few patterns; a real XML parser when a bank's file needs one
const tag = (name: string) => `<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>`;
const blocks = (xml: string, name: string) =>
	[...xml.matchAll(new RegExp(`${tag(name)}([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'g'))].map((match) => match[1]);
const first = (xml: string | undefined, name: string) => (xml === undefined ? undefined : blocks(xml, name)[0]);
const amountIn = (xml: string) => new RegExp(`<(?:[\\w-]+:)?Amt\\s+Ccy="(\\w+)"\\s*>([\\d.]+)<`).exec(xml);

const notCamt = () => new CodedError('BANK_STATEMENT_NOT_CAMT', 'Not a camt.053 or camt.054 file');

export function bookingsOf(xml: string): Booking[] {
	if (!/urn:iso:std:iso:20022:tech:xsd:camt\.05[34]\./.test(xml) || !/<\/(?:[\w-]+:)?Document>\s*$/.test(xml))
		throw notCamt();
	return blocks(xml, 'Ntry').flatMap((entry) => {
		const head = entry.split(new RegExp(tag('NtryDtls')))[0];
		const entryAmount = amountIn(head);
		if (!entryAmount) throw notCamt();
		const credit = first(head, 'CdtDbtInd') === 'CRDT';
		const bookingDate = (first(first(head, 'BookgDt'), 'Dt') ?? first(first(head, 'BookgDt'), 'DtTm') ?? '').slice(0, 10);
		const entryId = first(head, 'AcctSvcrRef') ?? first(head, 'NtryRef') ?? '';
		const payments = blocks(entry, 'TxDtls');
		const booking = (amount: RegExpExecArray, id: string, reference: string | undefined): Booking => ({
			id,
			credit,
			currency: amount[1],
			amount: amount[2],
			bookingDate,
			reference: reference?.replace(/\s/g, '') ?? null
		});
		if (payments.length <= 1) return [booking(amountIn(payments[0] ?? '') ?? entryAmount, entryId, first(first(payments[0], 'CdtrRefInf'), 'Ref'))];
		return payments.map((payment, index) =>
			booking(amountIn(payment) ?? entryAmount, first(first(payment, 'Refs'), 'AcctSvcrRef') ?? `${entryId}#${index + 1}`, first(first(payment, 'CdtrRefInf'), 'Ref'))
		);
	});
}
