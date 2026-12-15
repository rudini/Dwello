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
			{ id: '350100000000000001-1', credit: true, currency: 'CHF', amount: '442.90', bookingDate: '2025-03-10', reference: '210000000003139471430009017', batch: false, payer: 'Eva Frei', text: null },
			{ id: '350100000000000001-2', credit: true, currency: 'CHF', amount: '100.00', bookingDate: '2025-03-10', reference: '110001234560000000033000095', batch: false, payer: null, text: null },
			{ id: '350100000000000002', credit: false, currency: 'CHF', amount: '35.00', bookingDate: '2025-03-10', reference: null, batch: false, payer: null, text: null }
		]);
	});

	it('liest den Kontoauszug der UBS (camt.053) mit Namensraum-Präfix, Betrag nur in den Betragsdetails und Buchungszeitpunkt', () => {
		expect(bookingsOf(sample('ubs-camt053.xml'))).toEqual([
			{ id: 'UBS20250331-77', credit: true, currency: 'CHF', amount: '1000.00', bookingDate: '2025-03-31', reference: '000000000000000000000000016', batch: false, payer: null, text: null },
			{ id: 'UBS20250330-12', credit: true, currency: 'EUR', amount: '50.00', bookingDate: '2025-03-30', reference: null, batch: false, payer: null, text: null },
			{ id: 'UBS20250329-03', credit: true, currency: 'CHF', amount: '80.00', bookingDate: '2025-03-29', reference: null, batch: false, payer: null, text: 'Miete April' }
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

	// fach-review 1516-1 R1, R6, V-3
	const camt = (entries: string) =>
		`<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn>${entries}</Ntfctn></BkToCstmrDbtCdtNtfctn></Document>`;
	const entry = (inner: string) => `<Ntry><Amt Ccy="CHF">40.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><BookgDt><Dt>2025-01-05</Dt></BookgDt>${inner}</Ntry>`;

	it('übergeht vorgemerkte und stornierte Buchungen', () => {
		const xml = camt(
			entry('<Sts><Cd>PDNG</Cd></Sts><AcctSvcrRef>P-1</AcctSvcrRef>') +
				entry('<RvslInd>true</RvslInd><Sts><Cd>BOOK</Cd></Sts><AcctSvcrRef>R-1</AcctSvcrRef>') +
				entry('<RvslInd> 1 </RvslInd><Sts><Cd>BOOK</Cd></Sts><AcctSvcrRef>R-2</AcctSvcrRef>') +
				entry('<Sts>BOOK</Sts><AcctSvcrRef>B-1</AcctSvcrRef>')
		);
		expect(bookingsOf(xml).map((booking) => booking.id)).toEqual(['B-1']);
	});

	it('nimmt die NtryRef nicht als Bankreferenz', () => {
		expect(bookingsOf(camt(entry('<NtryRef>CH4431999123000889012</NtryRef>')))[0].id).toBeNull();
	});

	it('erkennt eine Sammelgutschrift ohne Einzelbuchungen', () => {
		const xml = camt(entry('<AcctSvcrRef>S-1</AcctSvcrRef><NtryDtls><Btch><NbOfTxs>3</NbOfTxs></Btch></NtryDtls>') + entry('<AcctSvcrRef>E-1</AcctSvcrRef>'));
		expect(bookingsOf(xml).map((booking) => [booking.id, booking.batch])).toEqual([
			['S-1', true],
			['E-1', false]
		]);
	});

	// fach-review 1516-2 V-9, V-13 (code review 1516-1 C-5): the credited amount, credit or debit per payment
	it('liest den gutgeschriebenen Betrag, nicht den Auftrags- oder Gebührenbetrag', () => {
		const xml = camt(
			entry(`<AcctSvcrRef>A-1</AcctSvcrRef><NtryDtls><TxDtls><AmtDtls><InstdAmt><Amt Ccy="EUR">45.00</Amt></InstdAmt><TxAmt><Amt Ccy="CHF">40.00</Amt></TxAmt></AmtDtls></TxDtls></NtryDtls>`)
		);
		expect(bookingsOf(xml).map((booking) => [booking.currency, booking.amount])).toEqual([['CHF', '40.00']]);
	});

	it('gibt den Zahlungen einer Sammelbuchung ohne eigenen Betrag nicht den Betrag der ganzen Buchung', () => {
		const xml = camt(entry('<AcctSvcrRef>S-2</AcctSvcrRef><NtryDtls><TxDtls><Refs/></TxDtls><TxDtls><Refs/></TxDtls></NtryDtls>'));
		expect(bookingsOf(xml).map((booking) => booking.amount)).toEqual(['0.00', '0.00']);
	});

	it('liest Gutschrift oder Belastung je Zahlung', () => {
		const xml = camt(entry('<AcctSvcrRef>D-1</AcctSvcrRef><NtryDtls><TxDtls><Amt Ccy="CHF">40.00</Amt><CdtDbtInd>DBIT</CdtDbtInd></TxDtls></NtryDtls>'));
		expect(bookingsOf(xml)[0].credit).toBe(false);
	});

	// code review 1516-2 C-7: camt.054.001.04 has no CdtDbtInd of its own in a payment, only that of its charges
	it('nimmt das Belastungszeichen einer Gebühr nicht als das der Zahlung', () => {
		const xml = camt(entry('<AcctSvcrRef>G-1</AcctSvcrRef><NtryDtls><TxDtls><Amt Ccy="CHF">40.00</Amt><Chrgs><Rcrd><Amt Ccy="CHF">0.50</Amt><CdtDbtInd>DBIT</CdtDbtInd></Rcrd></Chrgs></TxDtls></NtryDtls>'));
		expect(bookingsOf(xml)[0].credit).toBe(true);
	});

	// fach-review 1516-3 V-16: other amounts of a payment (a discount in its remittance) are not its amount
	it('nimmt einen Betrag in der Mitteilung nicht als Betrag der Zahlung', () => {
		const xml = camt(entry('<AcctSvcrRef>R-1</AcctSvcrRef><NtryDtls><TxDtls><RmtInf><Strd><RfrdDocAmt><DscntApldAmt><Amt Ccy="CHF">5.00</Amt></DscntApldAmt></RfrdDocAmt></Strd></RmtInf></TxDtls></NtryDtls>'));
		expect(bookingsOf(xml)[0].amount).toBe('40.00');
	});

	it.each([
		['ein PDF', '%PDF-1.7 binary'],
		['eine andere ISO-20022-Nachricht (pain.001)', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09"><CstmrCdtTrfInitn/></Document>'],
		['abgeschnittenes XML', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn><Ntry><Amt Ccy="CHF">1'],
		['eine Buchung ohne Betrag', '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><Ntry><CdtDbtInd>CRDT</CdtDbtInd></Ntry></Document>']
	])('weist %s als keinen Bankauszug zurück', (_, text) => {
		expect(() => bookingsOf(text)).toThrow(expect.objectContaining({ code: 'BANK_STATEMENT_NOT_CAMT' }));
	});

	// #1517: who paid and what for, to assign a credit without QR reference
	it('liest den Namen des Auftraggebers und die Mitteilung, auch ohne Pty und mit Zeichenreferenzen', () => {
		const xml = camt(
			entry(
				'<AcctSvcrRef>N-1</AcctSvcrRef><NtryDtls><TxDtls><RltdPties><Dbtr><Nm> Frei &amp; Muster </Nm><PstlAdr><TwnNm>Bern</TwnNm></PstlAdr></Dbtr><Cdtr><Nm>Vermieter</Nm></Cdtr></RltdPties><RmtInf><Ustrd>Nebenkosten</Ustrd><Ustrd>2024</Ustrd></RmtInf></TxDtls></NtryDtls>'
			) + entry('<AcctSvcrRef>N-2</AcctSvcrRef><NtryDtls><TxDtls></TxDtls></NtryDtls><AddtlNtryInf>Gutschrift Eva Frei</AddtlNtryInf>')
		);
		expect(bookingsOf(xml).map((booking) => [booking.payer, booking.text])).toEqual([
			['Frei & Muster', 'Nebenkosten 2024'],
			[null, 'Gutschrift Eva Frei']
		]);
	});

	// security audit: each start tag without its end tag made the search run to the end of the file again
	it('liest eine Datei mit vielen offenen Buchungen in linearer Zeit', () => {
		const xml = camt(entry('<AcctSvcrRef>B-1</AcctSvcrRef>') + '<Ntry>'.repeat(20_000) + '<Ntry x="1'.repeat(20_000));
		const started = performance.now();

		expect(bookingsOf(xml).map((booking) => booking.id)).toEqual(['B-1']);
		expect(performance.now() - started).toBeLessThan(500);
	});
});
