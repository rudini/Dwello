/**
 * #1516: the bookings of a bank statement (camt.054 or camt.053), read from the XML of two banks
 */
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { bookingsOf } from '../services/camt';

const sample = (name: string) => readFileSync(`${import.meta.dir}/fixtures/camt/${name}`, 'utf8');

describe('Buchungen eines Bankauszugs', () => {
	it('liest aus der Sammelbuchung von PostFinance (camt.054) jede Gutschrift mit QR-Referenz einzeln und die Belastung', () => {
		expect(bookingsOf(sample('postfinance-camt054.xml'))).toEqual([
			{ id: '350100000000000001-1', credit: true, currency: 'CHF', amount: '442.90', bookingDate: '2025-03-10', reference: '210000000003139471430009017' },
			{ id: '350100000000000001-2', credit: true, currency: 'CHF', amount: '100.00', bookingDate: '2025-03-10', reference: '110001234560000000033000095' },
			{ id: '350100000000000002', credit: false, currency: 'CHF', amount: '35.00', bookingDate: '2025-03-10', reference: null }
		]);
	});

	it('liest den Kontoauszug der UBS (camt.053) mit Namensraum-Präfix, Betrag nur in den Betragsdetails und Buchungszeitpunkt', () => {
		expect(bookingsOf(sample('ubs-camt053.xml'))).toEqual([
			{ id: 'UBS20250331-77', credit: true, currency: 'CHF', amount: '1000.00', bookingDate: '2025-03-31', reference: '000000000000000000000000016' },
			{ id: 'UBS20250330-12', credit: true, currency: 'EUR', amount: '50.00', bookingDate: '2025-03-30', reference: null },
			{ id: 'UBS20250329-03', credit: true, currency: 'CHF', amount: '80.00', bookingDate: '2025-03-29', reference: null }
		]);
	});

	it('nummeriert die Zahlungen einer Sammelbuchung ohne eigene Bankreferenz nach der Buchung', () => {
		const xml = `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.04"><BkToCstmrDbtCdtNtfctn><Ntfctn><Ntry>
			<Amt Ccy="CHF">30.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><BookgDt><Dt>2025-01-05</Dt></BookgDt><AcctSvcrRef>B-9</AcctSvcrRef>
			<NtryDtls><TxDtls><Amt Ccy="CHF">10.00</Amt></TxDtls><TxDtls><Amt Ccy="CHF">20.00</Amt></TxDtls></NtryDtls>
			</Ntry></Ntfctn></BkToCstmrDbtCdtNtfctn></Document>`;
		expect(bookingsOf(xml).map((booking) => [booking.id, booking.amount])).toEqual([
			['B-9#1', '10.00'],
			['B-9#2', '20.00']
		]);
	});

	it.each([
		['ein PDF', '%PDF-1.7 binary'],
		['eine andere ISO-20022-Nachricht (pain.001)', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09"><CstmrCdtTrfInitn/></Document>'],
		['abgeschnittenes XML', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn><Ntry><Amt Ccy="CHF">1'],
		['eine Buchung ohne Betrag', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><Ntry><CdtDbtInd>CRDT</CdtDbtInd></Ntry></Document>']
	])('weist %s als keinen Bankauszug zurück', (_, text) => {
		expect(() => bookingsOf(text)).toThrow(expect.objectContaining({ code: 'BANK_STATEMENT_NOT_CAMT' }));
	});
});
