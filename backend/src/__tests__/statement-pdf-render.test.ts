/**
 * The statement PDF as the tenant reads it, rendered from given data (no database)
 */

import { describe, expect, it, spyOn } from 'bun:test';
import { generateStatementPDFBase64, type StatementPDFData } from '../services/pdf.service';
import { calculateBalance } from '../services/calculation.service';
import { generateQRBillForStatement } from '../services/qr-bill.service';
import * as qrBill from '../services/qr-bill.service';
import { readPdf } from './helpers/pdf-text';

const config = { iban: 'CH4431999123000889012', companyName: 'Muster Immobilien AG', address: 'Firmenweg 9', postalCode: '8001', city: 'Zürich' };

const refund: StatementPDFData = {
	id: '00000000-0000-0000-0000-000000000001',
	statementNumber: 'NK-1-2025-0001',
	statementDate: '2026-02-15',
	periodStart: '2025-01-01',
	periodEnd: '2025-12-31',
	rentalDays: 365,
	tenant: { firstName: 'Nina', lastName: 'Brunner', address: 'Seeweg 15', postalCode: '6003', city: 'Luzern' },
	apartment: { number: 'A2', floor: 0, area: '82.00' },
	building: { name: 'Seepark', address: 'Seeweg 15', place: '6003 Luzern' },
	lineItems: [{ category: 'Hauswart', key: 'Pro Fläche (m²)', totalAmount: 3060, apartmentShare: 784.13, periodShare: 1, tenantShare: 784.13 }],
	rentalStart: '2025-01-01',
	rentalEnd: '2025-12-31',
	periodDays: 365,
	subtotal: 784.13,
	managementFee: 0,
	managementFeePercent: 0,
	totalCosts: 784.13,
	totalAdvancePayments: 878,
	balance: -93.85 // 784.13 − 878.00 = −93.87, commercially to 5 Rappen: a statement made before #79 keeps it
};

// Width and height in mm of each field drawn with 0.75 pt corner marks (pdfkit: «0.75 w», then «x y m/l» lines, «S»)
const blankFields = (streams: string[]) =>
	streams.flatMap((content) =>
		[...content.matchAll(/0\.75 w\n(?:.*\n)*?((?:[\d.]+ [\d.]+ [ml]\n)+)S/g)].map(([, path]) => {
			const points = [...path.matchAll(/([\d.]+) ([\d.]+) [ml]/g)].map(([, x, y]) => [Number(x), Number(y)]);
			const extent = (i: number) => Math.round((Math.max(...points.map((p) => p[i])) - Math.min(...points.map((p) => p[i]))) / (72 / 25.4));
			return [extent(0), extent(1)];
		})
	);

const textOf = async (data: StatementPDFData) => readPdf(Buffer.from(await generateStatementPDFBase64(data, config, 'de'), 'base64'));

describe('PDF einer Rückerstattung', () => {
	it('nennt die Rückerstattung als Betrag ohne Minuszeichen und ohne Zahlteil', async () => {
		const pdf = await textOf(refund);

		expect(pdf.flowing).toContain('Rückerstattung 93.85');
		expect(pdf.flowing).not.toContain('-93.85');
		expect(pdf.flowing).not.toContain('Zahlteil');
		expect(pdf.pages).toBe(1);
	});

	// Ein Entwurf vor der Einführung der Anteile hat keine gespeicherten Anteile: die Spalten bleiben leer
	it('lässt Wohnungs- und Zeitanteil älterer Abrechnungen leer', async () => {
		const older = { ...refund, lineItems: [{ ...refund.lineItems[0], apartmentShare: null, periodShare: null }] };

		expect((await textOf(older)).flowing).toContain("Hauswart Pro Fläche (m²) 3'060.00 – – 784.13");
	});
});

// #84 FR-7: «1er», not «1e»
// #597: the first floor below ground has no number in any language, from the second on it is counted (as the screens)
describe('Stockwerk unter dem Boden im PDF', () => {
	it.each([
		['de', -1, 'Wohnung A2, UG, 82.00'],
		['de', -2, 'Wohnung A2, 2. UG, 82.00'],
		['fr', -1, 'Appartement A2, sous-sol, 82.00'],
		['fr', -2, 'Appartement A2, 2e sous-sol, 82.00'],
		['it', -1, 'Appartamento A2, piano interrato, 82.00'],
		['it', -2, 'Appartamento A2, 2° piano interrato, 82.00']
	] as const)('nennt auf %s das Stockwerk %i als «%s»', async (language, floor, text) => {
		const data = { ...refund, apartment: { ...refund.apartment, floor } };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64'));

		expect(pdf.flowing).toContain(text);
	});
});

// #500: an apartment named by its floor («EG» on the ground floor) does not print the floor twice; in another language
// the floor's own name still says what «EG» means
describe('Wohnung, die nach ihrem Stockwerk heisst', () => {
	it.each([
		['de', 'EG', 0, 'Wohnung EG, 82.00 m²'],
		['de', '1. OG', 1, 'Wohnung 1. OG, 82.00 m²'],
		// Fachreview 500-1: the numbers the Gebäuderegister import proposes («EG Links»), typed without care («eg», «1.OG»)
		['de', 'EG Links', 0, 'Wohnung EG Links, 82.00 m²'],
		['de', '2. OG Links', 2, 'Wohnung 2. OG Links, 82.00 m²'],
		['de', 'eg', 0, 'Wohnung eg, 82.00 m²'],
		['de', '1.OG', 1, 'Wohnung 1.OG, 82.00 m²'],
		['fr', 'rez-de-chaussée', 0, 'Appartement rez-de-chaussée, 82.00'],
		// #597 (Fachreview 500-1 V-5): «UG» on the first floor below ground names it
		['de', 'UG', -1, 'Wohnung UG, 82.00 m²'],
		// Fachreview 597-1 V-2: a number typed with the count still names the first floor below ground
		['de', '1. UG', -1, 'Wohnung 1. UG, 82.00 m²'],
		['fr', '1er sous-sol', -1, 'Appartement 1er sous-sol, 82.00'],
		// the floor stays when it contradicts the number or is only the start of a word
		['de', 'EG', 1, 'Wohnung EG, 1. OG, 82.00 m²'],
		['de', 'EGG', 0, 'Wohnung EGG, EG, 82.00 m²'],
		// code review 500-1: a comma or a hyphen ends the floor's name; a dot is a dot, not any sign («1-OG»)
		['de', 'EG, links', 0, 'Wohnung EG, links, 82.00 m²'],
		['de', 'EG-1', 0, 'Wohnung EG-1, 82.00 m²'],
		['de', '1-OG', 1, 'Wohnung 1-OG, 1. OG, 82.00 m²'],
		// «1° piano» is the start of «1° piano interrato»: below ground on floor 1 contradicts it
		['it', '1° piano interrato', 1, 'Appartamento 1° piano interrato, 1° piano, 82.00'],
		// in another language the floor's own name says what «EG» means
		['fr', 'EG', 0, 'Appartement EG, rez-de-chaussée, 82.00'],
		['it', 'EG', 0, 'Appartamento EG, pianterreno, 82.00'],
		['en', 'EG', 0, 'Apartment EG, ground floor, 82.00']
	] as const)('nennt auf %s die Wohnung «%s» im Stockwerk %i als «%s»', async (language, number, floor, text) => {
		const data = { ...refund, apartment: { ...refund.apartment, number, floor } };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64'));

		expect(pdf.flowing).toContain(text);
	});

	it('nennt das Stockwerk weiter, wenn es zur Nummer etwas sagt', async () => {
		const data = { ...refund, apartment: { ...refund.apartment, number: '2.01', floor: 2 } };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, 'de'), 'base64'));

		expect(pdf.flowing).toContain('Wohnung 2.01, 2. OG, 82.00 m²');
	});
});

// British English counts «1st floor», «2nd floor» above the ground floor (461-native-en, EN-32), as the UI does
describe('Stockwerk im englischen PDF', () => {
	it.each([
		[1, 'A2, 1st floor'],
		[2, 'A2, 2nd floor'],
		[3, 'A2, 3rd floor'],
		[4, 'A2, 4th floor'],
		// #449 (Entscheid in #404, Punkt 5.3): below ground as in the UI
		[0, 'A2, ground floor,'],
		[-1, 'A2, basement,'],
		[-2, 'A2, 2nd basement,']
	])('nennt das Stockwerk %i als «%s»', async (floor, text) => {
		const data = { ...refund, apartment: { ...refund.apartment, floor } };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, 'en'), 'base64'));

		expect(pdf.flowing).toContain(text);
	});
});

describe('Heizkosten nach Mietstagen im PDF (#137)', () => {
	// a period whose months carry 0 % in the profile: the calculation shared the heating costs by days
	const byDays: StatementPDFData = {
		...refund,
		rentalDays: 48,
		periodDays: 92,
		lineItems: [{ category: 'Heizung', key: 'Pro Fläche (m²)', totalAmount: 1000, apartmentShare: 500, periodShare: 0.5217, byProfile: false, heating: true, tenantShare: 260.87 }]
	};

	it('nennt die Mietstage, kein Heizprofil und weiter das Recht auf die detaillierte Heizkostenabrechnung', async () => {
		const pdf = (await textOf(byDays)).flowing;
		expect(pdf).toContain('48/92 Tage');
		expect(pdf).not.toContain('Heizprofil');
		expect(pdf).toContain('detaillierte Abrechnung der Heiz- und Warmwasserkosten verlangen');
	});

	it('erklärt den Zeitanteil der Heizkosten nach dem Heizprofil, wenn eine Position danach geteilt ist', async () => {
		const byProfile = { ...byDays, lineItems: [{ ...byDays.lineItems[0], byProfile: true }], heating: { profile: 'Winter', percent: 52.17, months: [] } };
		expect((await textOf(byProfile)).flowing).toContain('Ihr Anteil ist der Wohnungsanteil mal der Zeitanteil. Der Prozentwert ist gerundet. Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil (siehe Heiz- und Warmwasserkosten).');
	});

	// #229: eine Periode, deren Monate nicht 100 % tragen, nennt beide Summen, in jeder Sprache
	it('nennt bei einer Periode unter einem Jahr die Summen der Monate, auch auf Englisch', async () => {
		const months = [{ month: 3, percentage: 10 }, { month: 4, percentage: 10 }, { month: 5, percentage: 10 }, { month: 6, percentage: 0 }];
		const short = { ...byDays, lineItems: [{ ...byDays.lineItems[0], byProfile: true }], heating: { profile: 'Winter', percent: 60, months, periodPercent: 50 } };
		const english = readPdf(Buffer.from(await generateStatementPDFBase64(short, config, 'en'), 'base64')).flowing;
		expect(english).toContain('; in total 30.00 %. The months of the billing period total 50.00 % in the heating profile.');
	});
});

// #1487 (PO 01.12.2026): the Zeitanteil of a position shared by the Heizprofil says so in the position itself, below
// the percentage; «–» and a Zeitanteil in days get no addition
describe('Zeitanteil nach Heizprofil in der Kostenübersicht des PDF', () => {
	const heating = { category: 'Heizung', key: 'Pro Fläche (m²)', totalAmount: 1000, apartmentShare: 500, periodShare: 0.43, byProfile: true, heating: true, tenantShare: 215 };
	const byProfile: StatementPDFData = { ...refund, lineItems: [heating], heating: { profile: 'Winter', percent: 43, months: [] } };
	const pdfIn = async (data: StatementPDFData, language: 'de' | 'fr' | 'it' | 'en') => readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64'));

	it.each([
		['de', 'nach Heizprofil'],
		['fr', 'selon le profil de chauffage'],
		['it', 'secondo il profilo di riscaldamento'],
		['en', 'under the heating profile']
	] as const)('nennt auf %s unter dem Prozentwert das Heizprofil, ohne ein Wort zu trennen', async (language, addition) => {
		const { text, flowing } = await pdfIn(byProfile, language);
		expect(flowing).toContain(`43.00 % ${addition} 215.00`);
		const lines = text.split('\n');
		for (const word of addition.split(' ')) expect(lines.some((line) => line.split(' ').includes(word))).toBe(true);
	});

	it('nennt das Heizprofil auch bei einer Position mit Rechnungen darunter und einer je Zeitraum', async () => {
		const part = { start: '2025-01-01', end: '2025-12-31', amount: 1000, days: 365, total: 365, profile: { percent: 43, months: [{ month: 1, percentage: 43 }], periodMonths: [{ month: 1, percentage: 100 }] } };
		const segment = { start: '2025-01-01', end: '2025-12-31', count: 2, keyShare: '70.00 / 140.00 m²', costs: 1000, apartment: 500, periodShare: 0.43, profileShare: 100, share: 215 };
		for (const item of [{ ...heating, invoiceParts: [part] }, { ...heating, segments: [segment] }])
			expect((await textOf({ ...byProfile, lineItems: [item] })).flowing).toContain('43.00 % nach Heizprofil 215.00');
	});

	it('lässt den Zeitanteil ohne Heizprofil, ohne Anteil und in Tagen ohne Zusatz', async () => {
		const others = [
			{ ...heating, category: 'Hauswart', byProfile: false, heating: false },
			{ ...heating, category: 'Wasser', periodShare: null },
			{ ...heating, category: 'Lift', periodShare: 1, byProfile: false, heating: false, shareDays: { days: 365, total: 365 } }
		];
		const { flowing } = await textOf({ ...byProfile, lineItems: [heating, ...others] });
		expect(flowing).toContain('Hauswart Pro Fläche (m²) 1\'000.00 500.00 43.00 % 215.00');
		expect(flowing).toContain('Wasser Pro Fläche (m²) 1\'000.00 500.00 – 215.00');
		expect(flowing).toContain('Lift Pro Fläche (m²) 1\'000.00 500.00 365/365 Tage 215.00');
	});

	// Fachreview 1487-1 V-1: an invoice in months with 0 % in the profile is shared by days (#137), also in a run with a profile
	it('lässt den Zusatz weg, wenn die Rechnungen der Heizposition nach Mietstagen geteilt sind', async () => {
		const byDays = { start: '2025-06-01', end: '2025-08-31', amount: 1000, days: 31, total: 92 };
		const segment = { start: '2025-01-01', end: '2025-12-31', count: 2, keyShare: '70.00 / 140.00 m²', costs: 1000, apartment: 500, periodShare: 0.337, share: 168.5 };
		for (const item of [{ ...heating, periodShare: 0.337, invoiceParts: [byDays] }, { ...heating, periodShare: 0.337, segments: [segment] }])
			expect((await textOf({ ...byProfile, lineItems: [item] })).flowing).toContain('33.70 % 215.00');
	});
});

const due: StatementPDFData = { ...refund, totalAdvancePayments: 600, balance: 184.15, paymentDeadline: '2026-03-17' };

// Der Saldo ist auf 5 Rappen gerundet; die Zeile «Rundung» lässt die Rechnung aufgehen
describe('Rundung des Saldos im PDF', () => {
	it('nennt die Rundung zwischen Akonto und Saldo, bei Nachzahlung und Rückerstattung', async () => {
		// von oben nach unten lesbar: der Betrag vor der Rundung, die Rundung dieses Betrags, der Saldo
		expect((await textOf(due)).flowing).toContain('Nachzahlung vor Rundung 184.13 Rundung auf 5 Rappen + 0.02 Nachzahlung 184.15');
		expect((await textOf(refund)).flowing).toContain('Rückerstattung vor Rundung 93.87 Rundung auf 5 Rappen – 0.02 Rückerstattung 93.85');
		expect((await textOf(refund)).flowing).toContain('auf 5 Rappen gerundet');
	});

	// Nur zugunsten des Mieters (#79): die Nachzahlung wird kleiner (–), die Rückerstattung grösser (+), um bis 4 Rappen
	it('zeigt die Rundung zugunsten des Mieters vom gezeigten Betrag aus', async () => {
		const rounded = (data: StatementPDFData) => ({ ...data, balance: calculateBalance(data.totalCosts, data.totalAdvancePayments) });
		expect((await textOf(rounded(due))).flowing).toContain('Nachzahlung vor Rundung 184.13 Rundung auf 5 Rappen – 0.03 Nachzahlung 184.10');
		expect((await textOf(rounded(refund))).flowing).toContain('Rückerstattung vor Rundung 93.87 Rundung auf 5 Rappen + 0.03 Rückerstattung 93.90');
		const smallest = rounded({ ...refund, totalCosts: 877.99 });
		expect((await textOf(smallest)).flowing).toContain('Rückerstattung vor Rundung 0.01 Rundung auf 5 Rappen + 0.04 Rückerstattung 0.05');
		const evened = rounded({ ...due, totalCosts: 600.03 });
		expect((await textOf(evened)).flowing).toContain('Nachzahlung vor Rundung 0.03 Rundung auf 5 Rappen – 0.03 Ausgeglichen 0.00');
	});

	// 1000.02 − 1000.00 gibt nach der Rundung 0: der Text sagt, dass nach der Rundung nichts zu bezahlen ist
	it('nennt bei einem Saldo von 0 nach der Rundung die Rundung statt gleich hoher Beträge', async () => {
		const evened = { ...due, totalCosts: 1000.02, totalAdvancePayments: 1000, balance: 0 };
		const pdf = (await textOf(evened)).flowing;
		expect(pdf).toContain('Nachzahlung vor Rundung 0.02 Rundung auf 5 Rappen – 0.02 Ausgeglichen 0.00');
		expect(pdf).toContain('Nach der Rundung auf 5 Rappen müssen Sie nichts bezahlen und erhalten nichts zurück.');
		expect(pdf).not.toContain('sind gleich hoch');
		// mit dem Versenden erledigt (bezahlt): der Text bleibt derselbe
		expect((await textOf({ ...evened, paidDate: '2026-03-01' })).flowing).toContain('Nach der Rundung auf 5 Rappen müssen Sie nichts bezahlen und erhalten nichts zurück.');
	});

	// Die Zeile passt in allen Sprachen auf eine Zeile, sonst kann der Saldo allein auf die nächste Seite rutschen
	it('nennt die Rundung auf Italienisch in einer Zeile mit ihrem Betrag', async () => {
		const it = readPdf(Buffer.from(await generateStatementPDFBase64(due, config, 'it'), 'base64')).flowing;
		expect(it).toContain('Arrotondamento a 5 centesimi + 0.02');
		expect(it).toContain('prima dell’arrotondamento 184.13');
	});

	it('lässt die Zeile weg, wenn nichts gerundet ist', async () => {
		expect((await textOf({ ...due, totalAdvancePayments: 600.03, balance: 184.1 })).flowing).not.toContain('Rundung');
	});
});

describe('PDF einer Nachzahlung', () => {
	// SIX: die Angaben im Zahlteil entsprechen dem QR-Code
	it('druckt die Mitteilung im Zahlteil wie im QR-Code', async () => {
		const fr = readPdf(Buffer.from(await generateStatementPDFBase64(due, config, 'fr'), 'base64')).flowing;

		expect(fr).toContain('Informations supplémentaires Décompte des charges NK-1-2025-0001');
	});

	// SIX: die Angaben im Zahlteil entsprechen dem QR-Code, auch wo er ein Zeichen ersetzt (#78)
	it('druckt Zahlungsempfänger und Zahlungspflichtigen wie im QR-Code', async () => {
		const shop = { ...config, companyName: 'Müller’s Immobilien' };
		const tenant = { firstName: 'Nina', lastName: 'D’Angelo', address: 'Seeweg 15', postalCode: '6003', city: 'Luzern' };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64({ ...due, tenant }, shop, 'de'), 'base64')).flowing;

		expect(pdf).toContain("Zahlbar an CH44 3199 9123 0008 8901 2 Müller's Immobilien Firmenweg 9 8001 Zürich");
		expect(pdf).toContain("Zahlbar durch Nina D'Angelo Seeweg 15 6003 Luzern");
	});

	// Der QR-Code nennt den Zahlungspflichtigen nur mit vollständiger Adresse; sonst lassen Empfangsschein und Zahlteil
	// unter «Zahlbar durch (Name/Adresse)» ein leeres Feld mit Eckmarken frei (SIX IG, #78)
	it('lässt ohne Postleitzahl und Ort ein Feld für Name und Adresse frei', async () => {
		const tenant = { firstName: 'Nina', lastName: 'Brunner' };
		const pdf = await textOf({ ...due, tenant });
		const fr = readPdf(Buffer.from(await generateStatementPDFBase64({ ...due, tenant }, config, 'fr'), 'base64')).flowing;

		expect(pdf.flowing.match(/Zahlbar durch \(Name\/Adresse\)/g)).toHaveLength(2);
		expect(pdf.flowing).not.toContain('Zahlbar durch Nina');
		expect(fr.match(/Payable par \(nom\/adresse\)/g)).toHaveLength(2);
		expect(blankFields(pdf.streams)).toEqual([[52, 20], [65, 25]]); // Empfangsschein, Zahlteil
		expect(blankFields((await textOf(due)).streams)).toEqual([]);
	});

	// Ein langer Zahlungsempfänger braucht im Empfangsschein mehr Zeilen: das Feld endet über «Währung» und «Betrag»
	it('lässt das Feld im Empfangsschein nicht in den Betrag reichen', async () => {
		const long = { ...config, companyName: 'Immobilienverwaltung Muster & Partner GmbH Winterthur', address: 'Hauptstrasse der Gemeinde Oberwinterthur 125b' };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64({ ...due, tenant: { firstName: 'Nina', lastName: 'Brunner' } }, long, 'de'), 'base64'));

		expect(blankFields(pdf.streams)[0][1]).toBeLessThan(20);
	});

	// Post ins Ausland: das Land in Grossbuchstaben allein auf der letzten Zeile der Adresse, ein Nachbarland in seiner
	// Sprache, jedes andere englisch; im Zahlteil der Ländercode vor der Postleitzahl, ausser in der Schweiz (#102)
	it('nennt bei einer Korrespondenzadresse im Ausland das Land in der Adresse und im Zahlteil', async () => {
		const abroad = { firstName: 'Nina', lastName: 'Brunner', address: 'Marktstätte 3', postalCode: '78462', city: 'Konstanz', country: 'DE' };
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64({ ...due, tenant: abroad }, config, 'fr'), 'base64'));

		expect(pdf.text).toContain('Nina Brunner\nMarktstätte 3\n78462 Konstanz\nDEUTSCHLAND');
		expect(pdf.text).toContain('DE-78462 Konstanz');
		expect(pdf.pages).toBe(2); // the payment part on a page of its own
		expect(pdf.pageTexts[0]).not.toContain('DE-'); // the address block keeps the postal code alone
		expect((await textOf({ ...due, tenant: { ...abroad, country: 'US' } })).text).toContain('78462 Konstanz\nUNITED STATES');
		expect((await textOf({ ...due, tenant: { ...abroad, country: 'LI' } })).text).toContain('LI-78462 Konstanz');
		const home = await textOf({ ...due, tenant: { ...abroad, country: 'CH' } });
		expect(home.text).toContain('78462 Konstanz\n');
		expect(home.text).not.toContain('SCHWEIZ');
		expect(home.text).not.toContain('CH-78462');
	});

	it('wiederholt den Tabellenkopf auf jeder Seite der Kostenübersicht', async () => {
		const many = { ...due, lineItems: Array.from({ length: 45 }, (_, i) => ({ ...refund.lineItems[0], category: `Kategorie ${i + 1}` })) };

		const pdf = await textOf(many);

		expect(pdf.pages).toBeGreaterThanOrEqual(3); // two pages of positions and the payment part
		expect(pdf.flowing.split('Kategorie Verteilschlüssel').length - 1).toBe(pdf.pages - 1);
	});

	// #465 (#103, CD-8): the embedded font prints every character as entered
	it('druckt jedes Zeichen eines Namens so, wie es erfasst ist', async () => {
		const pdf = await textOf({ ...due, tenant: { ...due.tenant, firstName: 'Łukasz', lastName: 'Dragoș' } });

		expect(pdf.flowing).toContain('Łukasz Dragoș');
		expect(pdf.flowing).not.toContain('Lukasz');
	});

	it('nennt die Grundlage der Verwaltungspauschale als Zwischensumme', async () => {
		const pdf = await textOf({ ...due, managementFee: 23.52, managementFeePercent: 3 });

		expect(pdf.flowing).toContain("3 % der Zwischensumme von CHF 784.13");
	});
});

describe('PDF ohne Saldo und einer bezahlten Abrechnung', () => {
	it('sagt bei Saldo 0, dass nichts zu bezahlen ist', async () => {
		const pdf = await textOf({ ...due, totalAdvancePayments: 784.13, balance: 0 });

		expect(pdf.flowing).toContain('Ausgeglichen');
		expect(pdf.flowing).not.toContain('mit dem Zahlteil');
	});

	// Eine bezahlte Abrechnung neu gedruckt: kein Zahlteil, sonst zahlt der Mieter zweimal
	it('druckt für eine bezahlte Abrechnung keinen Zahlteil', async () => {
		const pdf = await textOf({ ...due, paidDate: '2026-03-01' });

		expect(pdf.flowing).toContain('Bezahlt am 01.03.2026');
		expect(pdf.flowing).not.toContain('Zahlteil');
	});

	// Bei einer Rückerstattung hat die Verwaltung bezahlt: kein Dank an den Mieter
	it('nennt bei einer bezahlten Rückerstattung den Tag der Überweisung', async () => {
		const pdf = await textOf({ ...refund, paidDate: '2026-03-01' });

		expect(pdf.flowing).toContain('Überwiesen am 01.03.2026.');
		expect(pdf.flowing).not.toContain('Vielen Dank');
	});

	// Zwischensumme bis Saldo gehören zusammen: der Saldo stand sonst allein auf der nächsten Seite
	it('hält die Summen bis zum Saldo auf einer Seite', async () => {
		for (let n = 10; n <= 20; n++) {
			const items = Array.from({ length: n }, (_, i) => ({ ...refund.lineItems[0], category: `Kategorie ${i + 1}` }));
			const pages = (await textOf({ ...due, lineItems: items, managementFee: 23.52, managementFeePercent: 3 })).text.split('Seite ');
			const pageOf = (row: RegExp) => pages.findIndex((page) => row.test(page));

			// die Zeilen der Tabelle, nicht der Saldo-Kasten oben («CHF …»)
			expect([/Verwaltungspauschale/, /Ihre Nebenkosten\n\d/, /Nachzahlung\n\d/].map(pageOf), `${n} Positionen`).toEqual(Array(3).fill(pageOf(/Zwischensumme/)));
		}
	});

	it('nennt bei einer Rückerstattung den Termin', async () => {
		const pdf = await textOf({ ...refund, paymentDeadline: '2026-03-17' });

		expect(pdf.flowing).toContain('Wir überweisen Ihnen den Betrag bis 17.03.2026.');
	});
});

// #403: ein Saldo unter CHF 5 wird weder eingefordert noch ausbezahlt, sondern mit der nächsten Abrechnung verrechnet:
// kein Zahlteil, keine Bitte um die IBAN
describe('PDF mit einem Saldo unter CHF 5', () => {
	it('verrechnet eine kleine Nachzahlung mit der nächsten Abrechnung und druckt keinen Zahlteil', async () => {
		const pdf = await textOf({ ...due, totalAdvancePayments: 780, balance: 4.1, paymentDeadline: '2026-03-17', carried: true });

		expect(pdf.flowing).toContain('Nachzahlung CHF 4.10');
		expect(pdf.flowing).toContain(
			'Der Betrag ist kleiner als CHF 5.00. Wir verrechnen ihn mit der nächsten Nebenkostenabrechnung; Sie müssen jetzt nichts bezahlen.'
		);
		expect(pdf.flowing).not.toContain('Zahlteil');
	});

	it('verrechnet eine kleine Rückerstattung mit der nächsten Abrechnung und fragt nicht nach der IBAN', async () => {
		const pdf = await textOf({ ...refund, totalAdvancePayments: 787, balance: -2.85, paymentDeadline: '2026-03-17', carried: true });

		expect(pdf.flowing).toContain('Der Betrag ist kleiner als CHF 5.00. Wir verrechnen ihn mit der nächsten Nebenkostenabrechnung.');
		expect(pdf.flowing).not.toContain('bezahlen');
		expect(pdf.flowing).not.toContain('IBAN');
		expect(pdf.flowing).not.toContain('überweisen');
	});

	it('verrechnet den Betrag auf Französisch, Italienisch und Englisch', async () => {
		const data = { ...refund, totalAdvancePayments: 787, balance: -2.85, carried: true };
		const texts = await Promise.all(
			(['fr', 'it', 'en'] as const).map(async (language) => readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing)
		);

		expect(texts[0]).toContain('Le montant est inférieur à CHF 5.00. Nous le compensons avec le prochain décompte des charges.');
		expect(texts[1]).toContain('L’importo è inferiore a CHF 5.00. Lo compensiamo con il prossimo conteggio delle spese accessorie.');
		expect(texts[2]).toContain('The amount is less than CHF 5.00. We will offset it against the next utility cost statement.');
	});

	// #94 versendet: der Mieter hat gelesen, dass nichts folgt; der Text bleibt, ohne «Bezahlt am» und «Überwiesen am»
	it('sagt bei einer nach #94 erledigten Abrechnung weiter, dass der Betrag nicht eingefordert oder ausbezahlt wird', async () => {
		const waived = await textOf({ ...refund, totalAdvancePayments: 780, balance: 4.1, paidDate: '2026-02-15', waived: true });
		const back = await textOf({ ...refund, totalAdvancePayments: 787, balance: -2.85, paidDate: '2026-02-15', waived: true });

		expect(waived.flowing).toContain('Wir verzichten darauf; Sie müssen nichts bezahlen.');
		expect(waived.flowing).not.toContain('Bezahlt am');
		expect(waived.flowing).not.toContain('Zahlteil');
		expect(back.flowing).toContain('Wir zahlen ihn nicht aus.');
		expect(back.flowing).not.toContain('Überwiesen am');
	});

	it('fordert CHF 5.00 mit dem Zahlteil ein', async () => {
		const pdf = await textOf({ ...due, totalAdvancePayments: 779.15, balance: 5 });

		expect(pdf.flowing).toContain('Zahlteil');
	});

	// die Schlussabrechnung kennt keinen Mindestbetrag
	it('fordert auf der Schlussabrechnung auch CHF 4.10 mit dem Zahlteil ein', async () => {
		const pdf = await textOf({ ...due, totalAdvancePayments: 780, balance: 4.1, paymentDeadline: '2026-03-17' });

		expect(pdf.flowing).toContain('Zahlteil');
		expect(pdf.flowing).not.toContain('verrechnet');
		expect(pdf.flowing).not.toContain('kleiner als');
	});
});

// #403: der Übertrag der letzten Abrechnung desselben Mietvertrags, vor der Rundung in den Saldo gerechnet
describe('PDF mit einem Übertrag', () => {
	// 784.13 − 600.00 + 3.00 = 187.13, auf 5 Rappen zugunsten des Mieters 187.10
	const carriedIn: StatementPDFData = { ...due, balance: 187.1, carryOver: { statementNumber: 'NK-1-2024-0001', amount: 3 } };

	it('zählt eine übertragene Nachzahlung vor der Rundung dazu', async () => {
		const flowing = (await textOf(carriedIn)).flowing;

		expect(flowing).toContain('Akontobeiträge – 600.00 Übertrag aus Abrechnung NK-1-2024-0001: CHF 3.00 + 3.00');
		expect(flowing).toContain('Nachzahlung vor Rundung 187.13 Rundung auf 5 Rappen – 0.03 Nachzahlung 187.10');
	});

	// 784.13 − 600.00 − 3.00 = 181.13 → 181.10
	it('zieht eine übertragene Rückerstattung vor der Rundung ab', async () => {
		const flowing = (await textOf({ ...due, balance: 181.1, carryOver: { statementNumber: 'NK-1-2024-0001', amount: -3 } })).flowing;

		expect(flowing).toContain('Übertrag aus Abrechnung NK-1-2024-0001: CHF 3.00 – 3.00');
		expect(flowing).toContain('Nachzahlung vor Rundung 181.13');
	});

	it('nennt den Übertrag auf Französisch', async () => {
		const fr = readPdf(Buffer.from(await generateStatementPDFBase64(carriedIn, config, 'fr'), 'base64')).flowing;

		expect(fr).toContain('Report du décompte NK-1-2024-0001 : CHF 3.00');
	});
});

// #403 (6): die Bemerkung der Abrechnung steht im PDF, bei einer berichtigten Abrechnung etwa der Grund
describe('PDF mit einer Bemerkung', () => {
	it('druckt die Bemerkung', async () => {
		expect((await textOf({ ...due, notes: 'Berichtigt: die Hauswartrechnung fehlte.' })).flowing).toContain('Berichtigt: die Hauswartrechnung fehlte.');
	});
});

describe('QR-Code im Zahlteil', () => {
	// 46 mm gedruckt: mit 166 Pixeln waren die Module ungleich breit; jetzt ganze Pixel je Modul, scharf auch beim Druck
	it('bettet den QR-Code mit ganzen Pixeln je Modul in Druckauflösung ein', async () => {
		const { qrCodeImage } = await generateQRBillForStatement({ id: due.id, statementNumber: due.statementNumber, balance: '184.15', tenant: due.tenant }, config);
		const width = qrCodeImage.readUInt32BE(16); // PNG header

		expect(width).toBeGreaterThanOrEqual(500);
		expect(width % 10).toBe(0);
	});
});

const heated: StatementPDFData = {
	...due,
	heating: { profile: 'Heizung Mittelland', percent: 44.2, months: [{ month: 11, percentage: 10.7 }, { month: 12, percentage: 13 }] },
	fuel: { category: 'Heizöl und Brennstoffe für die Zentralheizung inklusive Tankreinigung und Tankrevision', openingDate: '2025-01-01', opening: 1000, invoices: 3000, closingDate: '2025-12-31', closing: 500, total: 3500 }
};

describe('Heiz- und Warmwasserkosten im PDF', () => {
	it('schreibt die Anteile der Monate einheitlich mit zwei Stellen', async () => {
		expect((await textOf(heated)).flowing).toContain('Nov 10.70 %, Dez 13.00 %');
	});

	// «Jun 3.70» und «%» standen auf zwei Zeilen
	it('trennt einen Monatsanteil nicht von seinem Prozentzeichen', async () => {
		const months = [13.6, 12.1, 11.5, 9.3, 5.6, 3.7].map((percentage, i) => ({ month: i + 1, percentage }));
		const pdf = await textOf({ ...heated, heating: { profile: 'Heizung + Warmwasser', percent: 55.8, months } });

		expect(pdf.text).toContain('Jun 3.70 %');
	});

	// #451, Punkt 3: ein angebrochener Monat steht mit seinem Bruch, Einzug am 5. Januar: 18.00 % × 27/31 = 15.68 %
	it('nennt bei einem angebrochenen Monat den Monatsanteil und die Tage', async () => {
		const months = [{ month: 1, percentage: 15.68, full: 18, days: 27, total: 31 }, { month: 2, percentage: 14 }];
		const pdf = await textOf({ ...heated, heating: { profile: 'Winter', percent: 95.36, months } });

		expect(pdf.flowing).toContain('Jan 15.68 % (18.00 % × 27/31 Tage), Feb 14.00 %');
	});

	// #451, Punkt 3 (#256 V-1): auch eine Heizposition nach Heizprofil druckt einen gerundeten Prozentwert
	it('sagt bei einer Heizposition nach Heizprofil, dass der Prozentwert gerundet ist', async () => {
		const byProfile = { ...heated, lineItems: [{ ...refund.lineItems[0], category: 'Heizung', periodShare: 0.388742, byProfile: true, heating: true }] };

		expect((await textOf(byProfile)).flowing).toContain('Ihr Anteil ist der Wohnungsanteil mal der Zeitanteil. Der Prozentwert ist gerundet. Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil (siehe Heiz- und Warmwasserkosten).');
	});

	// Beim Tank zählt nicht die Rechnung, sondern der Verbrauch
	it('erklärt in der Fussnote, dass beim Tank der Verbrauch zählt', async () => {
		expect((await textOf(heated)).flowing).toContain('Kosten des Gebäudes bei Heizmaterial aus dem Tank: der Verbrauch');
		expect((await textOf(due)).flowing).not.toContain('aus dem Tank');
	});

	// #685 (Persona Dr. Weber P-1): the heating sentence points to its section like the tank sentence
	const own = { start: '2025-01-01', end: '2025-03-31', amount: 1000, days: 0, total: 90, profile: { percent: 0, months: [], periodMonths: [{ month: 1, percentage: 18 }] } };
	it.each([
		['de', 'Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil (siehe Heiz- und Warmwasserkosten).', 'Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil (siehe Heiz- und Warmwasserkosten); bei einer Rechnung mit Leistungszeitraum'],
		['fr', 'Pour les frais de chauffage, la part temporelle est la part selon le profil de chauffage (voir « Frais de chauffage et d’eau chaude »).', 'Pour les frais de chauffage, la part temporelle est la part selon le profil de chauffage (voir « Frais de chauffage et d’eau chaude ») ; pour une facture avec période de prestation'],
		['it', 'Per le spese di riscaldamento la quota temporale è la quota secondo il profilo di riscaldamento (vedi «Spese di riscaldamento e acqua calda»).', 'Per le spese di riscaldamento la quota temporale è la quota secondo il profilo di riscaldamento (vedi «Spese di riscaldamento e acqua calda»); per una fattura con periodo di prestazione'],
		['en', 'For heating costs, the time share is the share under the heating profile (see ‘Heating and hot water costs’).', 'For heating costs, the time share is the share under the heating profile (see ‘Heating and hot water costs’); for an invoice with a service period']
	] as const)('verweist auf %s im Satz zu den Heizkosten auf den Abschnitt Heiz- und Warmwasserkosten', async (language, plain, parts) => {
		const line = { ...refund.lineItems[0], category: 'Heizung', periodShare: 0.442, byProfile: true, heating: true };
		const pdf = async (item: StatementPDFData['lineItems'][number]) =>
			readPdf(Buffer.from(await generateStatementPDFBase64({ ...heated, lineItems: [item] }, config, language), 'base64')).flowing;

		expect(await pdf(line)).toContain(plain);
		expect(await pdf({ ...line, invoiceParts: [own] })).toContain(parts);
	});

	// Fachreview 685-1 V-3: the Italian pointer names the section as its heading, in «»
	it('nennt auf Italienisch beim Tank den Abschnitt wie seine Überschrift', async () => {
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(heated, config, 'it'), 'base64')).flowing;
		expect(text).toContain('il consumo (vedi «Spese di riscaldamento e acqua calda»).');
	});

	// #685 (Persona Dr. Weber P-3): the months' shares say they are shares of the heating profile
	it.each([
		['de', 'Anteile der Monate Ihres Mietverhältnisses im Heizprofil, das die Heizkosten eines Jahres auf die zwölf Monate verteilt: Nov 10.70 %, Dez 13.00 %'],
		['fr', 'Parts des mois de votre bail dans le profil de chauffage, qui répartit les frais de chauffage d’une année sur les douze mois : nov. 10.70 %, déc. 13.00 %'],
		['it', 'Quote dei mesi del suo rapporto di locazione nel profilo di riscaldamento, che ripartisce le spese di riscaldamento di un anno sui dodici mesi: nov 10.70 %, dic 13.00 %'],
		['en', 'Monthly shares in the heating profile during your tenancy (the profile spreads a year’s heating costs over the twelve months): Nov 10.70 %, Dec 13.00 %']
	] as const)('nennt auf %s die Monate des Mietverhältnisses als Anteile im Heizprofil', async (language, months) => {
		expect(readPdf(Buffer.from(await generateStatementPDFBase64(heated, config, language), 'base64')).flowing).toContain(months);
	});
});

// Das PDF nennt das Gebäude und seine Kosten mit den Worten der App (statements_building_costs), nicht «Liegenschaft» (#249)
describe('Gebäude im PDF', () => {
	it('sagt «Gebäude» und «Kosten des Gebäudes»', async () => {
		const { flowing } = await textOf(due);

		expect(flowing).toContain('Gebäude Seepark');
		expect(flowing).toContain('Kosten des Gebäudes: die Rechnungen der Abrechnungsperiode');
		expect(flowing).toContain('Wohnungsanteil: der Anteil Ihrer Wohnung an den Kosten des Gebäudes nach dem Verteilschlüssel');
		expect(flowing).not.toContain('Liegenschaft');
	});

	it.each([
		['fr', 'Immeuble Seepark', 'Coûts de l’immeuble', 'la part des coûts de l’immeuble qui revient à votre logement'],
		['it', 'Immobile Seepark', 'Costi dell’immobile', 'la quota dei costi dell’immobile a carico del suo appartamento'],
		['en', 'Building Seepark', 'Building costs', 'your apartment’s part of the building costs']
	] as const)('sagt auf %s die Worte der App', async (language, building, costs, apartmentShare) => {
		const { flowing } = readPdf(Buffer.from(await generateStatementPDFBase64(due, config, language), 'base64'));

		expect(flowing).toContain(building);
		expect(flowing).toContain(costs);
		expect(flowing).toContain(apartmentShare);
		expect(flowing).not.toContain('Costi immobile'); // #447: also the notes, not only the column
	});
});

// Zwei Rechnungen über verschiedene Leistungszeiträume, Einzug am 15. August: 600 × 0/91 + 1'200 × 47/92 (#226)
describe('Rechnungen einer Position über verschiedene Tage im PDF', () => {
	const invoiceParts = [
		{ start: '2025-04-01', end: '2025-06-30', amount: 600, days: 0, total: 91 },
		{ start: '2025-07-01', end: '2025-09-30', amount: 1200, days: 47, total: 92 }
	];
	const mixed = { ...due, lineItems: [{ ...refund.lineItems[0], totalAmount: 1800, apartmentShare: 900, periodShare: 0.3406, invoiceParts, tenantShare: 306.52 }] };

	it.each([
		['fr', "Période de prestation 01.07.2025 – 30.09.2025 : CHF 1'200.00, 47 jours de location sur 92", "Votre part : 900.00 × part temporelle (600.00 × 0/91 + 1'200.00 × 47/92) / 1'800.00 = 306.52", 'Le pourcentage est arrondi ; votre part découle du calcul figurant sous le poste.'],
		['it', "Periodo di prestazione 01.07.2025 – 30.09.2025: CHF 1'200.00, 47 giorni di locazione su 92", "La sua quota: 900.00 × quota temporale (600.00 × 0/91 + 1'200.00 × 47/92) / 1'800.00 = 306.52", 'Se una voce del conteggio comprende fatture relative a giorni diversi, il calcolo è riportato sotto la voce.'],
		['en', "Service period 01.07.2025 – 30.09.2025: CHF 1'200.00; your days rented: 47 of 92", "Your share: 900.00 × time share (600.00 × 0/91 + 1'200.00 × 47/92) / 1'800.00 = 306.52", 'If a statement line has invoices covering different periods, the calculation is shown below it. Your share is the apartment share multiplied by the time share. The percentage is rounded; your share is based on the calculation shown below the statement line.']
	] as const)('nennt die Tage jeder Rechnung und die Berechnung auch auf %s', async (language, line, share, note) => {
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(mixed, config, language), 'base64')).flowing;
		expect(text).toContain(line);
		expect(text).toContain(share);
		expect(text).toContain(note); // the terms of docs/design/i18n-begriffe.md (#226, C-8, C-10)
	});

	// #241 P-2, P-3: jede Zeile sagt, was ihre Zahlen sind, und die Berechnung führt bis zu Ihrem Anteil
	it('beschriftet jede Rechnung mit ihrem Leistungszeitraum und rechnet bis zu Ihrem Anteil', async () => {
		const text = (await textOf(mixed)).flowing;
		expect(text).toContain("Leistungszeitraum 01.07.2025 – 30.09.2025: CHF 1'200.00, Ihre Mietstage 47 von 92 Tagen");
		expect(text).toContain("Ihr Anteil: 900.00 × Zeitanteil (600.00 × 0/91 + 1'200.00 × 47/92) / 1'800.00 = 306.52");
	});

	// #451, Punkt 3 (#256 P-5): «Ihre / Mietstage» brach über zwei Zeilen; ein geschütztes Leerzeichen hält es zusammen
	it('trennt «Ihre Mietstage» nicht über zwei Zeilen', async () => {
		const { text } = await textOf(mixed);

		// each line of the PDF is one piece of text: the protected space keeps both words on one line
		expect(text).toContain('Ihre Mietstage 47');
		expect(text).not.toMatch(/Ihre\s*\n\s*Mietstage/);
	});

	// #451, Punkt 1 (Fachreview V-6): eine Gutschrift über die Mietstage, die Rechnung davor: der Zeitanteil ist negativ,
	// 300 × (900 × 0/91 − 300 × 47/92) / 600 = −76.63
	it('erklärt einen negativen Zeitanteil', async () => {
		const credit = [
			{ start: '2025-04-01', end: '2025-06-30', amount: 900, days: 0, total: 91 },
			{ start: '2025-07-01', end: '2025-09-30', amount: -300, days: 47, total: 92 }
		];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 600, apartmentShare: 300, periodShare: -0.2554, invoiceParts: credit, tenantShare: -76.63 }] };

		expect((await textOf(data)).flowing).toContain('Ein negativer Zeitanteil entsteht, wenn eine Gutschrift (negativer Betrag) Ihre Mietstage betrifft, die Rechnungen derselben Position aber nicht: Sie erhalten Ihren Teil der Gutschrift.');
		expect((await textOf(mixed)).flowing).not.toContain('negativer Zeitanteil');
	});

	// #451, Punkt 1 (Fachreview V-7): Rechnungen, die zusammen null ergeben, mit dem Bruch des Verteilschlüssels, in jeder
	// Sprache; ohne Bruch mit dem Anteil in Prozent
	it.each([
		['de', 'Ihr Anteil: (900.00 × 47/92 – 900.00 × 0/91) × 70.00 / 140.00 m² (Anteil Ihrer Wohnung nach dem Verteilschlüssel) = 229.89'],
		['fr', 'Votre part : (900.00 × 47/92 – 900.00 × 0/91) × 70.00 / 140.00 m² (part de votre logement selon la clé de répartition) = 229.89'],
		['it', 'La sua quota: (900.00 × 47/92 – 900.00 × 0/91) × 70.00 / 140.00 m² (quota del suo appartamento secondo la chiave di riparto) = 229.89'],
		['en', 'Your share: (900.00 × 47/92 – 900.00 × 0/91) × 70.00 / 140.00 m² (your apartment’s share under the distribution key) = 229.89']
	] as const)('rechnet Rechnungen, die zusammen null ergeben, mit dem Anteil der Wohnung nach dem Verteilschlüssel auf %s', async (language, line) => {
		const zero = [
			{ start: '2025-07-01', end: '2025-09-30', amount: 900, days: 47, total: 92 },
			{ start: '2025-04-01', end: '2025-06-30', amount: -900, days: 0, total: 91 }
		];
		const item = { ...mixed.lineItems[0], keyShare: '70.00 / 140.00 m²', totalAmount: 0, apartmentShare: 0, periodShare: 0, invoiceParts: zero, tenantShare: 229.89 };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64({ ...mixed, lineItems: [item] }, config, language), 'base64')).flowing;

		expect(text).toContain(line);
		if (language === 'de') {
			expect(text).toContain('0.00 0.00 – 229.89');
			const noKey = (await textOf({ ...mixed, lineItems: [{ ...item, keyShare: undefined }] })).flowing;
			expect(noKey).toContain('× 50.00 % (Anteil Ihrer Wohnung nach dem Verteilschlüssel) = 229.89');
		}
	});

	// #451, Punkt 2 (#257 V-2): ein negativer Betrag steht mit Minus in der Berechnung, nicht als «+ -300.00»
	it('druckt einen negativen Betrag in der Berechnung mit Minus', async () => {
		const credit = [
			{ start: '2025-07-01', end: '2025-09-30', amount: 900, days: 47, total: 92 },
			{ start: '2025-01-01', end: '2025-12-31', amount: -300, days: 139, total: 365, noPeriod: true as const }
		];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 600, apartmentShare: 600, periodShare: 0.5248, invoiceParts: credit, tenantShare: 345.54 }] };
		const text = (await textOf(data)).flowing;

		expect(text).toContain("Ihr Anteil: 600.00 × Zeitanteil (900.00 × 47/92 – 300.00 × 139/365) / 600.00 = 345.54");
		expect(text).not.toContain('+ -');
	});

	// #241 V-1: eine Rechnung ohne Leistungszeitraum und eine über die Periode hinaus heissen nicht einfach «Leistungszeitraum»
	const special = [
		{ start: '2025-01-01', end: '2025-12-31', amount: 600, days: 139, total: 365, noPeriod: true as const },
		{ start: '2025-11-01', end: '2025-12-31', amount: 795.65, days: 61, total: 61, whole: { start: '2025-11-01', end: '2026-01-31', amount: 1200 } }
	];
	it.each([
		['de', 'Rechnung ohne Leistungszeitraum, gilt für die ganze Abrechnungsperiode: CHF 600.00, Ihre Mietstage 139 von 365 Tagen', "Leistungszeitraum 01.11.2025 – 31.01.2026 (Rechnung CHF 1'200.00 für 92 Tage), davon 01.11.2025 – 31.12.2025 (61 Tage): CHF 795.65, Ihre Mietstage 61 von 61 Tagen"],
		['fr', 'Facture sans période de prestation, valable pour toute la période de décompte : CHF 600.00, 139 jours de location sur 365 jours', "Période de prestation 01.11.2025 – 31.01.2026 (facture de CHF 1'200.00 pour 92 jours), dont 01.11.2025 – 31.12.2025 (61 jours) : CHF 795.65, 61 jours de location sur 61"],
		['it', 'Fattura senza periodo di prestazione, vale per l’intero periodo di conteggio: CHF 600.00, 139 giorni di locazione su 365 giorni', "Periodo di prestazione 01.11.2025 – 31.01.2026 (fattura di CHF 1'200.00 per 92 giorni), di cui 01.11.2025 – 31.12.2025 (61 giorni): CHF 795.65, 61 giorni di locazione su 61"],
		['en', 'Invoice without a service period, applies to the whole billing period: CHF 600.00; your days rented: 139 of 365 days', "Service period 01.11.2025 – 31.01.2026 (invoice of CHF 1'200.00 for 92 days), of which 01.11.2025 – 31.12.2025 (61 days): CHF 795.65; your days rented: 61 of 61"]
	] as const)('nennt eine Rechnung ohne und eine über die Periode hinaus auf %s als solche', async (language, without, beyond) => {
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1395.65, apartmentShare: 697.83, periodShare: 0.7338, invoiceParts: special, tenantShare: 512.08 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;
		expect(text).toContain(without);
		expect(text).toContain(beyond);
	});

	// #236: eine Zeile ohne Leistungszeitraum nennt ihre Rechnung, in jeder Sprache; die eindeutige nicht
	it.each([
		['de', 'Rechnung vom 30.09.2025 (Nr. SR-2025-17) ohne Leistungszeitraum, gilt für die ganze Abrechnungsperiode: CHF 600.00, Ihre Mietstage 139 von 365 Tagen'],
		['fr', 'Facture du 30.09.2025 (n° SR-2025-17) sans période de prestation, valable pour toute la période de décompte : CHF 600.00, 139 jours de location sur 365 jours'],
		['it', 'Fattura del 30.09.2025 (n. SR-2025-17) senza periodo di prestazione, vale per l’intero periodo di conteggio: CHF 600.00, 139 giorni di locazione su 365 giorni'],
		['en', 'Invoice dated 30.09.2025 (no. SR-2025-17) without a service period, applies to the whole billing period: CHF 600.00; your days rented: 139 of 365 days']
	] as const)('nennt die Rechnung einer Zeile ohne Leistungszeitraum auf %s', async (language, line) => {
		const named = [{ ...special[0], description: 'Hauswartung Q3', invoiceDate: '2025-09-30', invoiceNumber: 'SR-2025-17' }, { ...special[1], description: 'Hauswartung Winter', invoiceDate: '2026-02-05' }];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1395.65, apartmentShare: 697.83, periodShare: 0.7338, invoiceParts: named, tenantShare: 512.08 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;
		expect(text).toContain(line);
		expect(text).not.toContain('Hauswartung');
		expect(text).not.toContain('05.02.2026');
	});

	// #1470 (Fachreview 1470-1 V-3): eine Lieferung in den Tank zählt über die ganze Periode; die Zeile nennt ihre Rechnung,
	// keinen Leistungszeitraum, den kein Beleg zeigt, in jeder Sprache
	it.each([
		['de', 'Rechnung vom 05.10.2025, Lieferung in den Tank, gilt für die ganze Abrechnungsperiode: CHF 900.00, Ihre Mietstage 139 von 365 Tagen'],
		['fr', 'Facture du 05.10.2025, livraison dans la citerne, valable pour toute la période de décompte : CHF 900.00, 139 jours de location sur 365 jours'],
		['it', 'Fattura del 05.10.2025, fornitura nel serbatoio, vale per l’intero periodo di conteggio: CHF 900.00, 139 giorni di locazione su 365 giorni'],
		['en', 'Invoice dated 05.10.2025, delivery into the tank, applies to the whole billing period: CHF 900.00; your days rented: 139 of 365 days']
	] as const)('nennt eine Lieferung in den Tank unter ihrer Position auf %s als solche', async (language, line) => {
		const parts = [{ start: '2025-01-01', end: '2025-12-31', amount: 900, days: 139, total: 365, delivery: true as const, invoiceDate: '2025-10-05' }, special[1]];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1695.65, apartmentShare: 847.83, periodShare: 0.5, invoiceParts: parts, tenantShare: 420 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;

		expect(text).toContain(line);
		expect(text).not.toContain('Leistungszeitraum 01.01.2025');
	});

	// #1470 (Fachreview 1470-1 V-3, Code-Review 1470-1 C-1): nach Heizprofil zählt die Lieferung mit dem Anteil der Periode
	it('nennt eine Lieferung in den Tank nach Heizprofil mit dem Anteil nach Heizprofil der Periode', async () => {
		const profile = { percent: 50, months: [], periodMonths: [] };
		const parts = [{ start: '2025-01-01', end: '2025-12-31', amount: 900, days: 139, total: 365, delivery: true as const, profile, invoiceDate: '2025-10-05' }, { ...special[1], profile }];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], byProfile: true, totalAmount: 1695.65, apartmentShare: 847.83, periodShare: 0.5, invoiceParts: parts, tenantShare: 423.92 }] };

		expect((await textOf(data)).flowing).toContain('Rechnung vom 05.10.2025, Lieferung in den Tank, gilt für die ganze Abrechnungsperiode: CHF 900.00, Anteil nach Heizprofil: 50.00 % (siehe Heiz- und Warmwasserkosten)');
	});

	// #1470 (Fachreview 1470-1 V-2, 1470-2 V-7), #1477 (Fachreview 1474-3 V-8): ohne Anfangs- oder Endbestand erklärt das PDF, warum die Lieferung über
	// die ganze Periode zählt, obwohl ihr Beleg einen Tag zeigt
	it.each([
		['de', 'Für den Tank sind der Anfangs- und der Endbestand nicht beide erfasst. Die Lieferungen von Heizmaterial in den Tank in dieser Abrechnungsperiode sind deshalb als Verbrauch abgerechnet; sie zählen über die ganze Abrechnungsperiode, auch wenn eine Lieferung einen Leistungszeitraum hat.'],
		['fr', 'Pour la citerne, le stock initial et le stock final ne sont pas saisis tous les deux. Les livraisons de combustible dans la citerne pendant cette période de décompte sont donc décomptées comme consommation ; elles comptent pour toute la période de décompte, même si une livraison a une période de prestation.'],
		['it', 'Per il serbatoio la scorta iniziale e la scorta finale non sono registrate entrambe. Le forniture di combustibile nel serbatoio in questo periodo di conteggio sono quindi conteggiate come consumo; contano per l’intero periodo di conteggio, anche se una fornitura ha un periodo di prestazione.'],
		['en', 'For the tank, the opening and the closing stock are not both recorded. The deliveries of fuel into the tank in this billing period are therefore billed as consumption; they count for the whole billing period, even if a delivery has a service period.']
	] as const)('erklärt auf %s, dass eine Lieferung in den Tank über die ganze Periode zählt', async (language, note) => {
		const text = async (tankDelivery: boolean) =>
			readPdf(Buffer.from(await generateStatementPDFBase64({ ...mixed, lineItems: [{ ...mixed.lineItems[0], tankDelivery }] }, config, language), 'base64')).flowing;

		expect(await text(true)).toContain(note);
		expect(await text(false)).not.toContain(note);
	});

	// #1478 (Fachreview 1478-1 V-1): a delivery of another fuel category than the tank's goes into no tank; the line
	// says so, in every language
	it.each([
		['de', 'Rechnung vom 05.10.2025, Lieferung von Heizmaterial, gilt für die ganze Abrechnungsperiode: CHF 900.00, Ihre Mietstage 139 von 365 Tagen'],
		['fr', 'Facture du 05.10.2025, livraison de combustible, valable pour toute la période de décompte : CHF 900.00, 139 jours de location sur 365 jours'],
		['it', 'Fattura del 05.10.2025, fornitura di combustibile, vale per l’intero periodo di conteggio: CHF 900.00, 139 giorni di locazione su 365 giorni'],
		['en', 'Invoice dated 05.10.2025, delivery of fuel, applies to the whole billing period: CHF 900.00; your days rented: 139 of 365 days']
	] as const)('nennt eine Lieferung einer anderen Brennstoff-Kategorie auf %s nicht als Lieferung in den Tank', async (language, line) => {
		const parts = [{ start: '2025-01-01', end: '2025-12-31', amount: 900, days: 139, total: 365, delivery: 'fuel' as const, invoiceDate: '2025-10-05' }, special[1]];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1695.65, apartmentShare: 847.83, periodShare: 0.5, invoiceParts: parts, tenantShare: 420 }] };

		expect(readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing).toContain(line);
	});

	// #1478 (Fachreview 1478-1 M-1, 1478-2 V-7): a delivery of another fuel category has no Tankbestand of its own; the
	// PDF names the category, says its purchase is billed over the whole period and a multi-day invoice is none, beside
	// the tank's notes or without them, in every language
	it.each([
		['de', 'Für «Holz» ist kein Tankbestand erfasst. Die Lieferungen in dieser Abrechnungsperiode sind deshalb als Verbrauch abgerechnet, getrennt vom Verbrauch aus dem Tank; sie zählen über die ganze Abrechnungsperiode, auch wenn eine Lieferung einen Leistungszeitraum hat. Eine Rechnung mit einem Leistungszeitraum über mehrere Tage, zum Beispiel für die Reinigung des Ofens, ist keine Lieferung: Sie zählt mit den Tagen, die in die Periode fallen.', 'Für den Tank sind'],
		['fr', 'Pour « Holz », aucun stock de combustible n’est saisi. Les livraisons pendant cette période de décompte sont donc décomptées comme consommation, séparément de la consommation de la citerne ; elles comptent pour toute la période de décompte, même si une livraison a une période de prestation. Une facture dont la période de prestation couvre plusieurs jours, par exemple pour le nettoyage du poêle, n’est pas une livraison : elle compte selon les jours compris dans la période.', 'Pour la citerne, le stock'],
		['it', 'Per «Holz» non è registrata alcuna scorta di combustibile. Le forniture in questo periodo di conteggio sono quindi conteggiate come consumo, separatamente dal consumo del serbatoio; contano per l’intero periodo di conteggio, anche se una fornitura ha un periodo di prestazione. Una fattura con un periodo di prestazione di più giorni, per esempio per la pulizia della stufa, non è una fornitura: conta secondo i giorni che rientrano nel periodo.', 'Per il serbatoio la scorta'],
		['en', 'For ‘Holz’ no fuel stock is recorded. The deliveries in this billing period are therefore billed as consumption, separately from the consumption from the tank; they count for the whole billing period, even if a delivery has a service period. An invoice with a service period of several days, for example for cleaning the stove, is not a delivery: it counts by the days that fall within the period.', 'For the tank, the opening']
	] as const)('erklärt auf %s, dass eine Lieferung einer anderen Brennstoff-Kategorie ohne Tankbestand über die ganze Periode zählt', async (language, note, tankNote) => {
		const text = async (tankDelivery: boolean | 'fuel', fuel?: StatementPDFData['fuel']) =>
			readPdf(Buffer.from(await generateStatementPDFBase64({ ...mixed, fuel, lineItems: [{ ...mixed.lineItems[0], category: 'Holz', tankDelivery }] }, config, language), 'base64')).flowing;
		const tank = await text('fuel');

		expect(tank).toContain(note);
		expect(tank).not.toContain(tankNote);
		expect(await text('fuel', heated.fuel)).toContain(note);
		expect(await text(true)).not.toContain(note);
	});

	// #1480 (Fachreview 1480-1 V-1): in a building recorded without a tank a delivery goes into no tank; the PDF says
	// the building has none, its purchase is billed over the whole period and names no tank's stocks, in every language
	it.each([
		['de', 'Das Gebäude hat keinen Tank, oder der Tank ist stillgelegt; ein Bestand an Heizmaterial wird nicht geführt. Abgerechnet sind deshalb die Lieferungen von Heizmaterial («Heizung») in dieser Abrechnungsperiode, also der Einkauf, nicht der Verbrauch. Sie zählen über die ganze Abrechnungsperiode, auch für Mieter, die vor einer Lieferung ausgezogen sind. Eine Rechnung mit einem Leistungszeitraum über mehrere Tage, zum Beispiel für die Reinigung des Ofens, ist keine Lieferung: Sie zählt mit den Tagen, die in die Periode fallen.', 'Für den Tank sind'],
		['fr', 'L’immeuble n’a pas de citerne, ou la citerne est désaffectée ; aucun stock de combustible n’est tenu. Sont donc décomptées les livraisons de combustible (« Heizung ») pendant cette période de décompte, c’est-à-dire les achats, et non la consommation. Elles comptent pour toute la période de décompte, aussi pour les locataires partis avant une livraison. Une facture dont la période de prestation couvre plusieurs jours, par exemple pour le nettoyage du poêle, n’est pas une livraison : elle compte selon les jours compris dans la période.', 'Pour la citerne, le stock'],
		['it', 'L’immobile non ha un serbatoio, oppure il serbatoio è dismesso; non viene tenuta alcuna scorta di combustibile. Sono quindi conteggiate le forniture di combustibile («Heizung») in questo periodo di conteggio, cioè gli acquisti, non il consumo. Contano per l’intero periodo di conteggio, anche per gli inquilini partiti prima di una fornitura. Una fattura con un periodo di prestazione di più giorni, per esempio per la pulizia della stufa, non è una fornitura: conta secondo i giorni che rientrano nel periodo.', 'Per il serbatoio la scorta'],
		['en', 'The building has no tank, or the tank is decommissioned; no fuel stock is kept. The deliveries of fuel (‘Heizung’) in this billing period are therefore billed, that is, the purchases, not the consumption. They count for the whole billing period, also for tenants who moved out before a delivery. An invoice with a service period of several days, for example for cleaning the stove, is not a delivery: it counts by the days that fall within the period.', 'For the tank, the opening']
	] as const)('erklärt auf %s, dass in einem Gebäude ohne Tank eine Lieferung über die ganze Periode zählt', async (language, note, tankNote) => {
		const text = async (tankDelivery: true | 'noTank') =>
			readPdf(Buffer.from(await generateStatementPDFBase64({ ...mixed, lineItems: [{ ...mixed.lineItems[0], category: 'Heizung', tankDelivery }] }, config, language), 'base64')).flowing;
		const [noTank, tank] = [await text('noTank'), await text(true)];

		expect(noTank).toContain(note);
		expect(tank).not.toContain(note);
		expect(noTank).not.toContain(tankNote);
	});

	it('nennt eine Lieferung in einem Gebäude ohne Tank als Lieferung von Heizmaterial, nicht in den Tank', async () => {
		const parts = [{ start: '2025-01-01', end: '2025-12-31', amount: 900, days: 139, total: 365, delivery: 'noTank' as const, invoiceDate: '2025-10-05' }, special[1]];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1695.65, apartmentShare: 847.83, periodShare: 0.5, invoiceParts: parts, tenantShare: 420 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, 'de'), 'base64')).flowing;

		expect(text).toContain('Rechnung vom 05.10.2025, Lieferung von Heizmaterial, gilt für die ganze Abrechnungsperiode: CHF 900.00, Ihre Mietstage 139 von 365 Tagen');
		expect(text).not.toContain('Lieferung in den Tank');
		expect(text).not.toContain('Für den Tank sind');
	});

	// Code-Review 1478-feature-1: a category with two positions (two keys) is named once
	it('nennt eine Brennstoff-Kategorie mit zwei Positionen einmal', async () => {
		const wood = { ...mixed.lineItems[0], category: 'Holz', tankDelivery: 'fuel' as const };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64({ ...mixed, lineItems: [wood, wood] }, config, 'de'), 'base64')).flowing;

		expect(text).toContain('Für «Holz» ist kein Tankbestand erfasst.');
	});

	// #1478 (Fachreview 1478-2 V-6): beside a delivery of another fuel category the heating section says that only the
	// tank bills the consumption, in every language
	it.each([
		['de', 'Aus dem Tank wird das verbrauchte Heizmaterial abgerechnet, nicht der Einkauf. Für «Holz» ist kein Tankbestand erfasst: Dort sind die Lieferungen der Abrechnungsperiode abgerechnet, also der Einkauf (siehe Kostenübersicht).', 'Abgerechnet wird das verbrauchte Heizmaterial, nicht der Einkauf.'],
		['fr', 'Pour la citerne, le décompte porte sur le combustible consommé et non sur les achats. Pour « Holz », aucun stock de combustible n’est saisi : ce sont les livraisons de la période de décompte qui sont décomptées, donc les achats (voir Aperçu des coûts).', 'Le décompte porte sur le combustible consommé et non sur les achats.'],
		['it', 'Per il serbatoio si conteggia il combustibile consumato, non quello acquistato. Per «Holz» non è registrata alcuna scorta di combustibile: sono conteggiate le forniture del periodo di conteggio, quindi gli acquisti (vedi Riepilogo costi).', 'Si conteggia il combustibile consumato, non quello acquistato.'],
		['en', 'For the tank, the fuel consumed is billed, not the fuel purchased. For ‘Holz’ no fuel stock is recorded: the deliveries in the billing period are billed there, that is, the purchases (see Cost overview).', 'The fuel consumed is billed, not the fuel purchased.']
	] as const)('sagt im Heizungsabschnitt auf %s, dass nur aus dem Tank der Verbrauch abgerechnet ist', async (language, intro, tankIntro) => {
		const text = async (tankDelivery?: 'fuel') =>
			readPdf(Buffer.from(await generateStatementPDFBase64({ ...heated, lineItems: [...heated.lineItems, { ...heated.lineItems[0], category: 'Holz', tankDelivery }] }, config, language), 'base64')).flowing;

		const [fuel, tank] = [await text('fuel'), await text()];

		expect(fuel).toContain(intro);
		expect(fuel).not.toContain(tankIntro);
		expect(tank).toContain(tankIntro);
		expect(tank).not.toContain(intro);
	});

	// #451, Punkt 3 (V-8): zwei gleiche Zeilen mit Leistungszeitraum beginnen mit ihrer Rechnung, in jeder Sprache
	it.each([
		['de', 'Rechnung vom 05.10.2025 (Nr. 4711), Leistungszeitraum 01.07.2025 – 30.09.2025: CHF 900.00, Ihre Mietstage 47 von 92 Tagen', 'Rechnung vom 06.10.2025, Leistungszeitraum'],
		['fr', 'Facture du 05.10.2025 (n° 4711), période de prestation 01.07.2025 – 30.09.2025 : CHF 900.00, 47 jours de location sur 92', 'Facture du 06.10.2025, période de prestation'],
		['it', 'Fattura del 05.10.2025 (n. 4711), periodo di prestazione 01.07.2025 – 30.09.2025: CHF 900.00, 47 giorni di locazione su 92', 'Fattura del 06.10.2025, periodo di prestazione'],
		['en', 'Invoice dated 05.10.2025 (no. 4711), service period 01.07.2025 – 30.09.2025: CHF 900.00; your days rented: 47 of 92', 'Invoice dated 06.10.2025, service period']
	] as const)('nennt zwei gleiche Zeilen mit Leistungszeitraum vorne mit ihrer Rechnung auf %s', async (language, first, second) => {
		const twin = { start: '2025-07-01', end: '2025-09-30', amount: 900, days: 47, total: 92 };
		const twins = [{ ...twin, invoiceDate: '2025-10-05', invoiceNumber: '4711' }, { ...twin, invoiceDate: '2025-10-06' }, { ...invoiceParts[0], invoiceDate: '2025-07-05' }];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 2400, apartmentShare: 1200, periodShare: 0.3832, invoiceParts: twins, tenantShare: 459.78 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;

		expect(text).toContain(first);
		expect(text).toContain(second);
		expect(text).not.toContain('05.07.2025'); // the line over April to June is unique
	});

	// #451, Punkt 3: ohne Rechnungsnummer heisst die Zeile nur nach dem Rechnungsdatum; der Name steht vorne (V-8)
	it('nennt eine Rechnung ohne Rechnungsnummer nur mit ihrem Datum', async () => {
		const named = [{ ...special[0], description: 'Hauswartung Q3', invoiceDate: '2025-09-30' }, special[1]];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1395.65, apartmentShare: 697.83, periodShare: 0.7338, invoiceParts: named, tenantShare: 512.08 }] };

		expect((await textOf(data)).flowing).toContain('Rechnung vom 30.09.2025 ohne Leistungszeitraum, gilt für die ganze Abrechnungsperiode: CHF 600.00');
	});

	// #239: die Veränderung des Tankbestands ist keine Rechnung, in jeder Sprache
	it.each([
		['de', 'Veränderung Tankbestand 01.01.2025 – 31.12.2025: CHF 500.00, Ihre Mietstage 139 von 365 Tagen'],
		['fr', 'Variation du stock de combustible 01.01.2025 – 31.12.2025 : CHF 500.00, 139 jours de location sur 365'],
		['it', 'Variazione della scorta di combustibile 01.01.2025 – 31.12.2025: CHF 500.00, 139 giorni di locazione su 365'],
		['en', 'Change in fuel stock 01.01.2025 – 31.12.2025: CHF 500.00; your days rented: 139 of 365']
	] as const)('nennt die Veränderung des Tankbestands auf %s als solche', async (language, line) => {
		const stock = [
			{ start: '2025-07-01', end: '2025-09-30', amount: 900, days: 47, total: 92 },
			{ start: '2025-01-01', end: '2025-12-31', amount: 500, days: 139, total: 365, fuelStock: true as const }
		];
		const data = { ...mixed, lineItems: [{ ...mixed.lineItems[0], totalAmount: 1400, apartmentShare: 1400, periodShare: 0.4644, invoiceParts: stock, tenantShare: 650.19 }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;
		expect(text).toContain(line);
	});

	// Dr. Weber P-1 (#226), #241 P-1, V-2, V-6 bis V-8: die Erläuterung in kurzen Sätzen, mit dem gerundeten Prozentwert
	it('erklärt die Rechnungen unter der Position und den gerundeten Prozentwert in kurzen Sätzen', async () => {
		const text = (await textOf(mixed)).flowing;
		expect(text).toContain('Zeitanteil: Ihre Mietstage in der Abrechnungsperiode. Bei einer Rechnung mit Leistungszeitraum zählen Ihre Mietstage in diesem Zeitraum. Hat eine Abrechnungsposition Rechnungen über verschiedene Tage, steht die Berechnung darunter. Ihr Anteil ist der Wohnungsanteil mal der Zeitanteil. Der Prozentwert ist gerundet; Ihr Anteil folgt aus der Berechnung unter der Position.');
	});

	it('hält die Rechnungen beim Seitenwechsel bei ihrer Position, unter dem Tabellenkopf', async () => {
		const many = { ...mixed, lineItems: Array.from({ length: 30 }, (_, i) => ({ ...mixed.lineItems[0], category: `Kategorie ${i + 1}` })) };

		const pdf = await textOf(many);

		expect(pdf.pages).toBeGreaterThanOrEqual(3);
		expect(pdf.flowing.split('Kategorie Verteilschlüssel').length - 1).toBe(pdf.pages - 1);
		expect(pdf.flowing).not.toMatch(/Kategorie Verteilschlüssel[^(]*\d{2}\.\d{2}\.2025 – 30\.06\.2025/);
	});

	// Code-Review C-1: eine Position über mehrere Zeilen am Seitenende, ihre Rechnungen gingen ohne Tabellenkopf weiter
	// (nach 20, 21 und 62 Positionen brach die Formel auf die nächste Seite)
	it.each([20, 21, 62])('hält die Rechnungen auch bei einer langen Kategorie nach %i Positionen bei ihr', async (before) => {
		const long = { ...mixed.lineItems[0], category: 'Allgemeine Betriebskosten Treppenhaus Umgebung Garten Spielplatz Velokeller Waschküche Trocknungsraum' };
		const plain = (i: number) => ({ category: `Kat ${i}`, key: 'Pro Einheit', totalAmount: 100, apartmentShare: 50, periodShare: 0.3808, tenantShare: 19 });

		const { pageTexts } = await textOf({ ...mixed, lineItems: [...Array.from({ length: before }, (_, i) => plain(i)), long] });

		const pageOf = (text: string) => pageTexts.findIndex((page) => page.includes(text));
		expect([pageOf('01.04.2025'), pageOf('(600.00')]).toEqual([pageOf('306.52'), pageOf('306.52')]);
	});

});

// #71: Einzug im Mai, eine Heizrechnung für Januar bis März und eine ohne Leistungszeitraum: jede mit ihrem Anteil nach
// Heizprofil, die mit Leistungszeitraum mit den Monaten darin und der Teilung (nachrechenbar wie #232)
describe('Heizkosten mit Leistungszeitraum nach dem Heizprofil im PDF', () => {
	const months = (shares: [number, number][]) => shares.map(([month, percentage]) => ({ month, percentage }));
	const invoiceParts = [
		{ start: '2024-01-01', end: '2024-03-31', amount: 1000, days: 0, total: 91, profile: { percent: 0, months: [], periodMonths: months([[1, 18], [2, 14], [3, 11]]) } },
		{ start: '2024-01-01', end: '2024-12-31', amount: 1000, days: 245, total: 366, noPeriod: true as const, profile: { percent: 52, months: months([[5, 2], [12, 26]]), periodMonths: [] } }
	];
	const winter: StatementPDFData = {
		...due,
		heating: { profile: 'Winter', percent: 52, months: months([[5, 2], [6, 0], [7, 0], [8, 0], [9, 2], [10, 8], [11, 14], [12, 26]]) },
		lineItems: [{ category: 'Heizung', key: 'Pro Fläche (m²)', totalAmount: 2000, apartmentShare: 2000, periodShare: 0.26, invoiceParts, byProfile: true, heating: true, tenantShare: 520 }]
	};

	it('nennt jede Rechnung mit ihrem Anteil nach Heizprofil und rechnet bis zu Ihrem Anteil', async () => {
		const text = (await textOf(winter)).flowing;
		expect(text).toContain("Leistungszeitraum 01.01.2024 – 31.03.2024: CHF 1'000.00, Anteile der Monate im Heizprofil: Jan 18.00 %, Feb 14.00 %, Mär 11.00 %; zusammen 43.00 %. Anteile der Monate Ihres Mietverhältnisses darin: keine; zusammen 0.00 %. Anteil nach Heizprofil: 0.00 % / 43.00 % = 0.00 %");
		expect(text).toContain("Rechnung ohne Leistungszeitraum, gilt für die ganze Abrechnungsperiode: CHF 1'000.00, Anteil nach Heizprofil: 52.00 % (siehe Heiz- und Warmwasserkosten)");
		expect(text).toContain("Ihr Anteil: 2'000.00 × Zeitanteil (1'000.00 × 0.00 % + 1'000.00 × 52.00 %) / 2'000.00 = 520.00");
	});

	// Fachreview 1, M-1 und M-3: der Satz zum Heizprofil gilt nur für die Rechnung ohne Leistungszeitraum
	it('schränkt den Anteil im Heizungsabschnitt und die Erläuterung auf Rechnungen ohne Leistungszeitraum ein', async () => {
		const text = (await textOf(winter)).flowing;
		expect(text).toContain('Heizkosten nach Heizprofil «Winter»: 52.00 % für eine Rechnung ohne Leistungszeitraum. Bei einer Rechnung mit Leistungszeitraum zählen die Monate des Heizprofils darin; ihr Anteil steht unter der Abrechnungsposition.');
		expect(text).toContain('Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil (siehe Heiz- und Warmwasserkosten); bei einer Rechnung mit Leistungszeitraum zählen die Monate des Heizprofils darin. Haben diese Monate im Heizprofil zusammen 0 %, zählen stattdessen Ihre Mietstage darin.');
		expect((await textOf(heated)).flowing).toContain('44.20 % des Wohnungsanteils an den Heizkosten in der Abrechnungsperiode');
	});

	// #1470 (Fachreview 1470-2 V-6): zählt eine Lieferung in den Tank mit dem Anteil der Periode, nennt der Satz sie mit,
	// nicht nur eine Rechnung ohne Leistungszeitraum, in jeder Sprache
	it.each([
		['de', 'Heizkosten nach Heizprofil «Winter»: 52.00 % für eine Rechnung, die für die ganze Abrechnungsperiode gilt. Bei einer anderen Rechnung mit Leistungszeitraum zählen die Monate des Heizprofils darin; ihr Anteil steht unter der Abrechnungsposition.'],
		['fr', 'Frais de chauffage selon le profil « Winter » : 52.00 % pour une facture valable pour toute la période de décompte. Pour une autre facture avec période de prestation, ce sont les mois du profil de chauffage compris dans cette période qui comptent ; sa part figure sous le poste du décompte.'],
		['it', 'Spese di riscaldamento secondo il profilo «Winter»: 52.00 % per una fattura che vale per l’intero periodo di conteggio. Per un’altra fattura con periodo di prestazione contano i mesi del profilo di riscaldamento compresi in tale periodo; la quota di tale fattura figura sotto la voce del conteggio.'],
		['en', 'Heating costs under the heating profile ‘Winter’: 52.00 % for an invoice that applies to the whole billing period. For any other invoice with a service period, the months of the heating profile within it count; its share is shown below the statement line.']
	] as const)('nennt im Heizungsabschnitt auf %s den Anteil auch für eine Lieferung in den Tank', async (language, note) => {
		const [dated, { noPeriod: _, ...whole }] = invoiceParts;
		const delivered = { ...winter, lineItems: [{ ...winter.lineItems[0], invoiceParts: [dated, { ...whole, delivery: true as const }] }] };
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(delivered, config, language), 'base64')).flowing;

		expect(text).toContain(note);
	});

	// #509: hat keine Heizrechnung einen fehlenden Leistungszeitraum, nennt der Satz keinen Anteil für eine solche und
	// keine Monate, aus denen er käme; jede Rechnungszeile zeigt ihre Monate (der Text liest geschützte Leerzeichen als Leerzeichen)
	const quarter = { start: '2024-04-01', end: '2024-06-30', amount: 1000, days: 61, total: 91, profile: { percent: 40, months: months([[5, 2], [6, 0]]), periodMonths: months([[4, 3], [5, 2], [6, 0]]) } };
	const quarters = { ...winter.lineItems[0], invoiceParts: [invoiceParts[0], quarter], periodShare: 0.2, tenantShare: 400 };
	it.each([
		['de', 'Heizkosten nach Heizprofil «Winter»: Bei einer Rechnung mit Leistungszeitraum zählen die Monate des Heizprofils darin; ihr Anteil steht unter der Abrechnungsposition.', 'ohne Leistungszeitraum', 'Anteile der Monate Ihres Mietverhältnisses im Heizprofil, das die Heizkosten eines Jahres auf die zwölf Monate verteilt:'],
		['fr', 'Frais de chauffage selon le profil « Winter » : pour une facture avec période de prestation, ce sont les mois du profil de chauffage compris dans cette période qui comptent ; sa part figure sous le poste du décompte.', 'sans période de prestation', 'Parts des mois de votre bail dans le profil de chauffage, qui répartit les frais de chauffage d’une année sur les douze mois :'],
		['it', 'Spese di riscaldamento secondo il profilo «Winter»: per una fattura con periodo di prestazione contano i mesi del profilo di riscaldamento compresi in tale periodo; la quota di tale fattura figura sotto la voce del conteggio.', 'senza periodo di prestazione', 'Quote dei mesi del suo rapporto di locazione nel profilo di riscaldamento, che ripartisce le spese di riscaldamento di un anno sui dodici mesi:'],
		['en', 'Heating costs under the heating profile ‘Winter’: For an invoice with a service period, the months of the heating profile within it count; its share is shown below the statement line.', 'without a service period', 'Monthly shares in the heating profile during your tenancy (the profile spreads a year’s heating costs over the twelve months):']
	] as const)('nennt auf %s keinen Anteil für eine Rechnung ohne Leistungszeitraum, wenn keine fehlt', async (language, note, absent, runMonths) => {
		const text = readPdf(Buffer.from(await generateStatementPDFBase64({ ...winter, lineItems: [quarters] }, config, language), 'base64')).flowing;
		expect(text).toContain(note);
		expect(text).not.toContain('52.00 %');
		expect(text).not.toContain(absent);
		expect(text).not.toContain(runMonths);
	});

	// Fachreview #509, M-1: eine zweite Heizposition über die Periode trägt den Anteil des Laufs ohne Rechnungszeilen; er
	// bleibt mit seinen Monaten nachrechenbar (hält das bisherige Verhalten fest)
	it('nennt den Anteil des Laufs, solange eine Heizposition ihn ohne Rechnungszeilen trägt', async () => {
		const hotWater = { category: 'Warmwasser', key: 'Pro Fläche (m²)', totalAmount: 500, apartmentShare: 500, periodShare: 0.52, byProfile: true, heating: true, tenantShare: 260 };
		const text = (await textOf({ ...winter, lineItems: [quarters, hotWater] })).flowing;
		expect(text).toContain('Heizkosten nach Heizprofil «Winter»: 52.00 % für eine Rechnung ohne Leistungszeitraum.');
		expect(text).toContain('Anteile der Monate Ihres Mietverhältnisses im Heizprofil, das die Heizkosten eines Jahres auf die zwölf Monate verteilt: Mai 2.00 %');
	});

	// Fachreview 1, V-1: der Teil in der Periode nach Tagen, mit dem Beleg wie #241; darin die Monate des Heizprofils
	it('nennt bei einem Leistungszeitraum über die Periode hinaus den Beleg und die Monate in der Periode', async () => {
		const beyond = { start: '2024-01-01', end: '2024-03-31', amount: 905.03, days: 91, total: 91, whole: { start: '2023-10-01', end: '2024-03-31', amount: 1820 }, profile: { percent: 100, months: months([[1, 18], [2, 14], [3, 11]]), periodMonths: months([[1, 18], [2, 14], [3, 11]]) } };
		const text = (await textOf({ ...winter, lineItems: [{ ...winter.lineItems[0], invoiceParts: [beyond, invoiceParts[1]] }] })).flowing;
		expect(text).toContain("Leistungszeitraum 01.10.2023 – 31.03.2024 (Rechnung CHF 1'820.00 für 183 Tage), davon 01.01.2024 – 31.03.2024 (91 Tage): CHF 905.03, Anteile der Monate im Heizprofil: Jan 18.00 %, Feb 14.00 %, Mär 11.00 %; zusammen 43.00 %. Anteile der Monate Ihres Mietverhältnisses darin: Jan 18.00 %, Feb 14.00 %, Mär 11.00 %; zusammen 43.00 %. Anteil nach Heizprofil: 43.00 % / 43.00 % = 100.00 %");
	});

	it.each([
		['fr', "Période de prestation 01.01.2024 – 31.03.2024 : CHF 1'000.00, parts des mois dans le profil de chauffage : janv. 18.00 %, févr. 14.00 %, mars 11.00 % ; au total 43.00 %. Parts des mois de votre bail dans cette période : aucune ; au total 0.00 %. Part selon le profil de chauffage : 0.00 % / 43.00 % = 0.00 %", "Facture sans période de prestation, valable pour toute la période de décompte : CHF 1'000.00, part selon le profil de chauffage : 52.00 % (voir « Frais de chauffage et d’eau chaude »)", '52.00 % pour une facture sans période de prestation.'],
		['it', "Periodo di prestazione 01.01.2024 – 31.03.2024: CHF 1'000.00, quote dei mesi nel profilo di riscaldamento: gen 18.00 %, feb 14.00 %, mar 11.00 %; in totale 43.00 %. Quote dei mesi della sua locazione in tale periodo: nessuna; in totale 0.00 %. Quota secondo il profilo di riscaldamento: 0.00 % / 43.00 % = 0.00 %", "Fattura senza periodo di prestazione, vale per l’intero periodo di conteggio: CHF 1'000.00, quota secondo il profilo di riscaldamento: 52.00 % (vedi «Spese di riscaldamento e acqua calda»)", '52.00 % per una fattura senza periodo di prestazione.'],
		['en', "Service period 01.01.2024 – 31.03.2024: CHF 1'000.00, monthly shares in the heating profile: Jan 18.00 %, Feb 14.00 %, Mar 11.00 %; in total 43.00 %. Monthly shares during your tenancy within it: none; in total 0.00 %. Share under the heating profile: 0.00 % / 43.00 % = 0.00 %", "Invoice without a service period, applies to the whole billing period: CHF 1'000.00, share under the heating profile: 52.00 % (see ‘Heating and hot water costs’)", '52.00 % for an invoice without a service period.']
	] as const)('nennt die Rechnungen nach Heizprofil auch auf %s', async (language, line, run, note) => {
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(winter, config, language), 'base64')).flowing;
		expect(text).toContain(line);
		expect(text).toContain(run);
		expect(text).toContain(note);
	});
});

// #120, #358: die berichtigte Abrechnung nennt die ersetzte und rechnet an, was darauf schon bezahlt ist
describe('PDF einer berichtigten Abrechnung', () => {
	// bezahlt 100.00 auf NK-1-2025-0001: 784.13 − 600.00 − 100.00 = 84.13, auf 5 Rappen zugunsten des Mieters 84.10
	const corrected: StatementPDFData = {
		...due,
		statementNumber: 'NK-1-2025-0002',
		balance: 84.1,
		replaces: { statementNumber: 'NK-1-2025-0001', statementDate: '2026-02-01', paidOn: ['NK-1-2025-0001'], priorPayments: 100 }
	};

	// Fachreview W2e V-2: der Mieter hat die alte Abrechnung mit ihrem Zahlteil noch
	it('sagt, dass die ersetzte Abrechnung nicht mehr gilt und nur noch dieser Saldo zu bezahlen ist', async () => {
		expect((await textOf(corrected)).flowing).toContain(
			'Diese Abrechnung ersetzt die Abrechnung NK-1-2025-0001 vom 01.02.2026. Die Abrechnung NK-1-2025-0001 gilt nicht mehr. Bezahlen Sie nur noch den Saldo dieser Abrechnung.'
		);
	});

	it('verlangt bei einer Rückerstattung keine Zahlung', async () => {
		const flowing = (await textOf({ ...corrected, balance: -20 })).flowing;
		expect(flowing).toContain('Diese Abrechnung ersetzt die Abrechnung NK-1-2025-0001 vom 01.02.2026. Die Abrechnung NK-1-2025-0001 gilt nicht mehr.');
		expect(flowing).not.toContain('Bezahlen Sie nur noch');
	});

	it('zieht das schon Bezahlte vor der Rundung ab', async () => {
		const flowing = (await textOf(corrected)).flowing;
		expect(flowing).toContain('Akontobeiträge – 600.00 Bereits bezahlt auf NK-1-2025-0001 – 100.00');
		expect(flowing).toContain('Nachzahlung vor Rundung 84.13 Rundung auf 5 Rappen – 0.03 Nachzahlung 84.10');
		expect(flowing).toContain('bereits bezahlt CHF 100.00');
	});

	// Fachreview W2e V-4, V-11: jede Abrechnung der Kette; eine schon bezahlte Rückerstattung zählt dazu
	it('nennt jede Abrechnung, auf die zurückerstattet wurde, und zählt den Betrag dazu', async () => {
		const flowing = (
			await textOf({ ...corrected, balance: 204.1, replaces: { ...corrected.replaces!, paidOn: ['NK-1-2025-0001', 'NK-1-2025-0002'], priorPayments: -20 } })
		).flowing;
		expect(flowing).toContain('Bereits zurückerstattet auf NK-1-2025-0001 und NK-1-2025-0002 + 20.00');
		expect(flowing).toContain('bereits zurückerstattet CHF 20.00');
	});

	// Fachreview 448-1 V-2: der Saldo der ersetzten Abrechnung steht schon als Übertrag in der nächsten
	it('nennt einen schon übertragenen Saldo als verrechnet mit der nächsten Abrechnung', async () => {
		const flowing = (
			await textOf({
				...corrected,
				balance: 181.1,
				replaces: { ...corrected.replaces!, paidOn: [], priorPayments: 3, offsetWith: [{ statementNumber: 'NK-1-2026-0001', amount: 3 }] }
			})
		).flowing;
		expect(flowing).toContain('Akontobeiträge – 600.00 Bereits verrechnet mit NK-1-2026-0001 – 3.00');
		expect(flowing).not.toContain('Bereits bezahlt');
		expect(flowing).toContain('bereits verrechnet CHF 3.00');
	});

	it('nennt die ersetzte Abrechnung auf Französisch', async () => {
		const fr = readPdf(Buffer.from(await generateStatementPDFBase64(corrected, config, 'fr'), 'base64')).flowing;
		expect(fr).toContain('Ce décompte remplace le décompte NK-1-2025-0001 du 01.02.2026.');
		expect(fr).toContain('Déjà payé sur NK-1-2025-0001');
	});
});

// #453 (#325): with «Abgerechnet bis» in the period the PDF says what is billed already and from when the Akonto
// counts (#408, Punkt 3: Vertragsbeginn 01.01.2024, abgerechnet bis 29.02.2024, 31 of 366 days, Akonto 1 × 120.00)
describe('Abgerechnet bis im PDF', () => {
	const billed: StatementPDFData = {
		...refund,
		periodStart: '2024-01-01',
		periodEnd: '2024-12-31',
		periodDays: 366,
		rentalDays: 31,
		rentalStart: '2024-03-01',
		rentalEnd: '2024-03-31',
		billed: { until: '2024-02-29', tenancyStart: '2024-01-01' },
		totalAdvancePayments: 120,
		balance: 664.13
	};
	const textIn = async (data: StatementPDFData, language: 'de' | 'fr' | 'it' | 'en') =>
		readPdf(Buffer.from(await generateStatementPDFBase64(data, config, language), 'base64')).flowing;

	it.each([
		['de', 'Ihr Mietverhältnis in dieser Periode: 01.01.2024 – 31.03.2024. Ihre Nebenkosten und Akontobeiträge bis 29.02.2024 sind mit einer früheren Abrechnung abgerechnet. Diese Abrechnung umfasst 01.03.2024 – 31.03.2024 (31 Mietstage von 366 Tagen).', 'Akontobeiträge ab 01.03.2024'],
		['fr', 'Votre bail pendant cette période : 01.01.2024 – 31.03.2024. Vos frais accessoires et vos acomptes jusqu’au 29.02.2024 ont fait l’objet d’un décompte antérieur. Ce décompte couvre la période 01.03.2024 – 31.03.2024 (31 jours de location sur 366).', 'Acomptes à partir du 01.03.2024'],
		['it', 'Il suo rapporto di locazione in questo periodo: 01.01.2024 – 31.03.2024. Le sue spese accessorie e i suoi acconti fino al 29.02.2024 figurano in un conteggio precedente. Questo conteggio comprende il periodo 01.03.2024 – 31.03.2024 (31 giorni di locazione su 366).', 'Acconti dal 01.03.2024'],
		['en', 'Your tenancy in this period: 01.01.2024 – 31.03.2024. Your utility costs and advance payments up to 29.02.2024 have already been billed in an earlier statement. This statement covers 01.03.2024 – 31.03.2024 (31 of 366 days rented).', 'Advance payments from 01.03.2024']
	] as const)('nennt auf %s das Mietverhältnis, das schon Abgerechnete und das Akonto ab dem Tag danach', async (language, tenancy, advance) => {
		const text = await textIn(billed, language);
		expect(text).toContain(tenancy);
		expect(text).toContain(advance);
	});

	// «Abgerechnet bis» 15.03.2024: 16 Mietstage, Akonto 120 × 16/31 = 61.94
	it('nennt bei «Abgerechnet bis» mitten im Monat die Tage ab dem Tag danach', async () => {
		const mid = { ...billed, rentalDays: 16, rentalStart: '2024-03-16', billed: { until: '2024-03-15', tenancyStart: '2024-01-01' }, totalAdvancePayments: 61.94 };
		const text = await textIn(mid, 'de');
		expect(text).toContain('Diese Abrechnung umfasst 16.03.2024 – 31.03.2024 (16 Mietstage von 366 Tagen).');
		expect(text).toContain('Akontobeiträge ab 16.03.2024');
		expect(text).not.toContain('Geleistete Akontobeiträge ab'); // #477: the line is «Akontobeiträge»
	});

	// code review 453-3 C-8: the total relabelled, the lines of #464 below it
	it('nennt über den Akonto-Zeilen die Summe ab dem Tag nach «Abgerechnet bis»', async () => {
		const lines = { ...billed, advanceLines: [{ from: '2024-03-01', to: '2024-03-31', months: 1, amount: 120, total: 120 }] };
		expect(await textIn(lines, 'de')).toContain('Akontobeiträge ab 01.03.2024 – 120.00 1 Monat × CHF 120.00 (01.03.2024 – 31.03.2024) 120.00');
	});

	it('nennt das Akonto ohne «Abgerechnet bis» ohne Datum', async () => {
		const text = await textIn(refund, 'de');
		expect(text).toContain('Akontobeiträge');
		expect(text).not.toContain('Akontobeiträge ab');
	});

	// #408, Punkt 3: the line without «Abgerechnet bis» follows the native reads in fr and it
	it.each([
		['fr', 'Votre bail pendant cette période : 01.01.2025 – 31.12.2025 (365 jours de location sur 365)'],
		['it', 'Il suo rapporto di locazione in questo periodo: 01.01.2025 – 31.12.2025 (365 giorni di locazione su 365)']
	] as const)('nennt auf %s das Mietverhältnis ohne «Abgerechnet bis» nach der Native-Lesung', async (language, tenancy) => {
		expect(await textIn(refund, language)).toContain(tenancy);
	});

	it('nennt unter einer Heizrechnung mit Leistungszeitraum die abgerechneten Monate', async () => {
		const months = (shares: [number, number][]) => shares.map(([month, percentage]) => ({ month, percentage }));
		const part = { start: '2024-01-01', end: '2024-03-31', amount: 1000, days: 31, total: 91, profile: { percent: 25.58, months: months([[3, 11]]), periodMonths: months([[1, 18], [2, 14], [3, 11]]) } };
		const item = { category: 'Heizung', key: 'Pro Fläche (m²)', totalAmount: 1000, apartmentShare: 1000, periodShare: 0.2558, invoiceParts: [part], byProfile: true, heating: true, tenantShare: 255.81 };
		expect(await textIn({ ...billed, lineItems: [item] }, 'de')).toContain(
			'Anteile der abgerechneten Monate Ihres Mietverhältnisses darin: Mär 11.00 %; zusammen 11.00 %.'
		);
	});

	// #685 (Persona Dr. Weber P-3): the months' shares say they are shares of the heating profile
	it.each([
		['de', 'Anteile der abgerechneten Monate Ihres Mietverhältnisses im Heizprofil, das die Heizkosten eines Jahres auf die zwölf Monate verteilt: Mär 11.00 %'],
		['fr', 'Parts dans le profil de chauffage des mois de votre bail compris dans ce décompte (le profil répartit les frais de chauffage d’une année sur les douze mois) : mars 11.00 %'],
		['it', 'Quote dei mesi conteggiati del suo rapporto di locazione nel profilo di riscaldamento, che ripartisce le spese di riscaldamento di un anno sui dodici mesi: mar 11.00 %'],
		['en', 'Monthly shares in the heating profile of the months of your tenancy covered by this statement (the profile spreads a year’s heating costs over the twelve months): Mar 11.00 %']
	] as const)('nennt auf %s auf Seite 2 die abgerechneten Monate des Mietverhältnisses als Anteile im Heizprofil', async (language, months) => {
		const heatedBilled = { ...billed, heating: { profile: 'Winter', percent: 11, months: [{ month: 3, percentage: 11 }] } };
		expect(await textIn(heatedBilled, language)).toContain(months);
	});
});

// #686 P-4 (decided by the product owner): the heating note names the table's column «Wohnungsanteil», not
// «Heizkosten Ihrer Wohnung»; wording from fach-review 686-1 (docs/reviews/686-1-fach-review.md)
describe('Anteil nach Heizprofil mit dem Wort der Tabelle', () => {
	it.each([
		['de', 'Heizkosten nach Heizprofil «Heizung Mittelland»: 44.20 % des Wohnungsanteils an den Heizkosten in der Abrechnungsperiode'],
		['fr', 'Frais de chauffage selon le profil « Heizung Mittelland » : 44.20 % de la part du logement dans les frais de chauffage pour la période de décompte'],
		['it', 'Spese di riscaldamento secondo il profilo «Heizung Mittelland»: 44.20 % della quota appartamento delle spese di riscaldamento nel periodo di conteggio'],
		['en', 'Heating costs under the heating profile ‘Heizung Mittelland’: 44.20 % of the apartment share of the heating costs for the billing period']
	] as const)('nennt auf %s den Anteil als Teil des Wohnungsanteils', async (language, note) => {
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(heated, config, language), 'base64'));
		expect(pdf.flowing.replace(/\u00a0/g, ' ')).toContain(note);
	});
});

describe('Verwaltungspauschale auf Französisch und Italienisch', () => {
	// #405, #461: the words of Art. 4 al. 3 OBLF / cpv. 3 OLAL; «frais de gestion» are the costs of managing the property
	it('nennt sie wie das Gesetz «frais d’administration» und «spese amministrative»', async () => {
		const fee = { ...refund, managementFee: 23.52, managementFeePercent: 3, totalCosts: 807.65 };
		const text = async (language: 'fr' | 'it') =>
			readPdf(Buffer.from(await generateStatementPDFBase64(fee, config, language), 'base64')).flowing;

		expect(await text('fr')).toContain('Frais d’administration');
		expect(await text('it')).toContain('Spese amministrative');
	});
});

// #464 (#103, domain review 464-1 F-6, F-9): das Akonto als Monate mal Betrag, eine Zeile pro Betrag und angebrochenem
// Monat, mit geschlossenem Zeitraum; der Hinweis sagt, dass das vereinbarte Akonto abgezogen ist
describe('Akonto als Monate mal Betrag im PDF', () => {
	const changed: StatementPDFData = {
		...refund,
		totalAdvancePayments: 1141.94,
		balance: -357.8,
		advanceLines: [
			{ from: '2025-03-16', to: '2025-03-31', days: 16, daysInMonth: 31, amount: 120, total: 61.94 },
			{ from: '2025-04-01', to: '2025-12-31', months: 9, amount: 120, total: 1080 }
		]
	};

	it('nennt jede Zeile mit ihrem Betrag unter den Akontobeiträgen und den Hinweis zum vereinbarten Akonto', async () => {
		const pdf = await textOf(changed);

		expect(pdf.flowing).toContain("Akontobeiträge – 1'141.94 16/31 Tage × CHF 120.00 (16.03.2025 – 31.03.2025) 61.94 9 Monate × CHF 120.00 (01.04.2025 – 31.12.2025) 1'080.00");
		expect(pdf.flowing).toContain('Abgezogen sind die Akontobeiträge, die im Mietvertrag vereinbart sind. Haben Sie Akontobeiträge nicht bezahlt, regeln wir das ausserhalb dieser Abrechnung.');
	});

	it('nennt einen einzelnen Monat in der Einzahl, auch auf Französisch', async () => {
		const one = { ...changed, advanceLines: [{ from: '2025-12-01', to: '2025-12-31', months: 1, amount: 120, total: 120 }] };
		const french = readPdf(Buffer.from(await generateStatementPDFBase64(one, config, 'fr'), 'base64')).flowing;

		expect(french).toContain('1 mois × CHF 120.00 (01.12.2025 – 31.12.2025) 120.00');
		expect((await textOf(one)).flowing).toContain('1 Monat × CHF 120.00 (01.12.2025 – 31.12.2025) 120.00');
	});

	// #477 (product owner 2026-10-19, fach review 477-1): Dwello deducts the agreed Akonto, not the paid one
	it.each([
		['de', 'Akontobeiträge', 'Geleistete'],
		['fr', 'Acomptes', 'versés'],
		['it', 'Acconti', 'versati'],
		['en', 'Advance payments', 'made']
	] as const)('nennt die Zeile auf %s ohne «geleistet»', async (language, label, paid) => {
		const text = readPdf(Buffer.from(await generateStatementPDFBase64(changed, config, language), 'base64')).flowing;

		expect(text).toContain(`${label} – 1'141.94`);
		expect(text).not.toContain(paid);
	});

	it('zeigt bei einer älteren Abrechnung ohne gespeicherte Zeilen nur die Summe', async () => {
		expect((await textOf(refund)).flowing).not.toContain('Monate ×');
	});
});

// #465 (#103, DIV-14, DMR-09, DMR-10; Fachreview 465-1): the statement is a letter: letterhead with the Verwaltung's
// contact, place and date, salutation and introduction, the greeting after the notes; the Heizprofil's source
describe('Brief im PDF', () => {
	const contact = { ...config, phone: '044 123 45 67', email: 'info@muster.ch' };
	const letterOf = async (data: StatementPDFData, sender: object = contact, language: 'de' | 'fr' = 'de') =>
		readPdf(Buffer.from(await generateStatementPDFBase64(data, sender as typeof config, language), 'base64'));

	it('beginnt mit Briefkopf, Ort und Datum, Anrede und Einleitung und endet mit dem Gruss', async () => {
		const { flowing, pageTexts } = await letterOf(due);

		expect(pageTexts[0]).toContain('Muster Immobilien AG\nFirmenweg 9\n8001 Zürich\nTelefon 044 123 45 67\ninfo@muster.ch');
		expect(flowing).toContain('Zürich, 15.02.2026');
		expect(flowing).toContain('Guten Tag Nina Brunner, Sie erhalten die Nebenkostenabrechnung für die Abrechnungsperiode 01.01.2025 – 31.12.2025.');
		expect(flowing).toMatch(/Art\. 257b Abs\. 2 OR\)\. Freundliche Grüsse Muster Immobilien AG/);
		expect(flowing.indexOf('Freundliche Grüsse')).toBeLessThan(flowing.indexOf('Empfangsschein'));
	});

	it('lässt Telefon und E-Mail weg, wenn sie fehlen', async () => {
		const { pageTexts } = await letterOf(due, config);

		expect(pageTexts[0]).toContain('Muster Immobilien AG\nFirmenweg 9\n8001 Zürich\n');
		expect(pageTexts[0]).not.toContain('Telefon');
	});

	it('schreibt den Brief in der Sprache des Mieters', async () => {
		const { flowing } = await letterOf(due, contact, 'fr');

		expect(flowing).toContain('Téléphone 044 123 45 67');
		expect(flowing).toContain('Bonjour Nina Brunner, Veuillez trouver ci-dessous le décompte des charges pour la période de décompte du 01.01.2025 au 31.12.2025.');
		expect(flowing).toContain('Meilleures salutations Muster Immobilien AG');
	});

	it('nennt die Quelle der Monatsanteile des Heizprofils', async () => {
		const months = [{ month: 1, percentage: 18 }];
		const { flowing } = await letterOf({ ...heated, heating: { profile: 'Winter', percent: 18, months, source: 'Eigenes Profil des Vermieters' } });

		expect(flowing).toContain('Quelle der Monatsanteile: Eigenes Profil des Vermieters');
	});
});

// #1003 (Fachreview 1003-1): after a part payment the PDF asks for what is still open, in the box, on the receipt and the
// payment part; without one it stays as it was
describe('PDF nach einer Teilzahlung', () => {
	it('nennt im Kasten den offenen Betrag und was schon bezahlt ist, und verlangt im Zahlteil den Rest', async () => {
		const { flowing, text } = await textOf({ ...due, paidSoFar: 84.15 });

		expect(flowing).toContain('Offener Betrag CHF 100.00');
		expect(flowing).toContain('Bitte bezahlen Sie den offenen Betrag bis 17.03.2026 mit dem Zahlteil.');
		expect(flowing).toContain('Betrag der Abrechnung CHF 184.15 – Bereits bezahlt CHF 84.15');
		// box, receipt and payment part; the cost table still ends at the Saldo
		expect(text.split('100.00').length - 1).toBeGreaterThanOrEqual(3);
		expect(flowing).toContain('Nachzahlung 184.15');
	});

	// V-6: a part refund: the rest is «Offene Rückerstattung», without the request for the IBAN the tenant gave already
	it('nennt nach einer Teilrückerstattung die offene Rückerstattung', async () => {
		const { flowing } = await textOf({ ...refund, paidSoFar: -10 });

		expect(flowing).toContain('Offene Rückerstattung CHF 83.85');
		expect(flowing).toContain('Bereits zurückerstattet CHF 10.00');
		expect(flowing).not.toContain('Teilen Sie uns dafür Ihre IBAN mit');
	});

	// V-5, V-9: a corrected statement with a part payment of its own
	it('sagt auf einer berichtigten Abrechnung mit eigener Teilzahlung, dass nur noch der offene Betrag zu bezahlen ist', async () => {
		const corrected: StatementPDFData = {
			...due,
			statementNumber: 'NK-1-2025-0002',
			balance: 84.1,
			paidSoFar: 4.1,
			replaces: { statementNumber: 'NK-1-2025-0001', statementDate: '2026-02-01', paidOn: ['NK-1-2025-0001'], priorPayments: 100 }
		};
		const { flowing } = await textOf(corrected);

		expect(flowing).toContain('Bezahlen Sie nur noch den offenen Betrag dieser Abrechnung.');
		expect(flowing).toContain('Bereits bezahlt auf diese Abrechnung CHF 4.10');
		expect(flowing).toContain('Offener Betrag CHF 80.00');
	});

	// code review 1003-1 C-1: the amount in the QR code itself, which the text of the PDF does not show
	it('legt den offenen Betrag in den QR-Code', async () => {
		const qr = spyOn(qrBill, 'generateQRBillForStatement');
		try {
			await textOf({ ...due, paidSoFar: 84.15 });
			expect(qr.mock.calls.map(([statement]) => statement.balance)).toEqual(['100']);
		} finally {
			qr.mockRestore();
		}
	});

	// C-2: without a QR code (it could not be made) the payment info names the open amount
	it('nennt ohne QR-Code in den Zahlungsangaben den offenen Betrag', async () => {
		const qr = spyOn(qrBill, 'generateQRBillForStatement').mockRejectedValue(new Error('no QR code'));
		const error = spyOn(console, 'error').mockImplementation(() => {});
		try {
			const { flowing } = await textOf({ ...due, paidSoFar: 84.15 });
			expect(flowing).toMatch(/Zahlungsinformationen Konto .+ Betrag CHF 100\.00/); // code review 1003b-1 C-3
			expect(flowing).not.toMatch(/Betrag CHF 184\.15/);
		} finally {
			qr.mockRestore();
			error.mockRestore();
		}
	});

	it('bleibt ohne Teilzahlung, wie es war', async () => {
		const { flowing } = await textOf(due);

		expect(flowing).toContain('Nachzahlung CHF 184.15');
		expect(flowing).not.toContain('Offener Betrag');
	});
});

// #685 (Persona Dr. Weber P-4): when the totals do not fit, the last position moves with them under the repeated table
// header, and the explanation stays with them; a long category and a heating line with its own Leistungszeitraum make
// a long explanation, so each of the three breaks occurs between 3 and 12 positions
describe('Seitenwechsel vor den Summen im PDF', () => {
	const own = { start: '2025-01-01', end: '2025-03-31', amount: 1000, days: 0, total: 90, profile: { percent: 0, months: [], periodMonths: [{ month: 1, percentage: 18 }] } };
	const heating = { ...refund.lineItems[0], category: 'Heizung', periodShare: 0.442, byProfile: true, heating: true, invoiceParts: [own] };

	it.each([0, 1, 2, 3])('nimmt die letzte Position und die Erläuterung mit den Summen auf die nächste Seite, die erste Kategorie %i Zeilen länger', async (lines) => {
		const moved: number[] = [];
		for (let n = 3; n <= 12; n++) {
			const plain = Array.from({ length: n - 1 }, (_, i) => ({ ...refund.lineItems[0], category: `Kategorie ${i + 1}` }));
			plain[0] = { ...plain[0], category: `Kategorie 1${' Treppenhaus Velokeller Waschküche'.repeat(lines)}` };
			const { pageTexts } = await textOf({ ...heated, lineItems: [plain[0], heating, ...plain.slice(1)] });
			const pageOf = (row: RegExp) => pageTexts.findIndex((page) => row.test(page));
			const totals = pageOf(/Zwischensumme/);
			if (totals > 0) moved.push(n);

			const last = new RegExp(`Kategorie ${n - 1}\\n`);
			expect([last, /Nachzahlung\n\d/, /Kosten des Gebäudes: die/].map(pageOf), `${n} Positionen`).toEqual([totals, totals, totals]);
			if (totals > 0) expect(pageTexts[totals].replace(/\s+/g, ' '), `${n} Positionen`).toContain('Kategorie Verteilschlüssel');
		}
		expect(moved.length).toBeGreaterThan(0);
	});

	// Code-Review 685-1 C-1: a single position is also the last; the heading and the table header went alone to the
	// foot of page 1 (a long category makes the position tall)
	it('nimmt bei einer einzigen Position die Überschrift und den Tabellenkopf mit auf die nächste Seite', async () => {
		const tall = { ...refund.lineItems[0], category: `Hauswart${' Treppenhaus'.repeat(36)}` };
		const { pageTexts } = await textOf({ ...due, lineItems: [tall] });
		const pageOf = (text: string) => pageTexts.findIndex((page) => page.includes(text));

		expect([pageOf('Kostenübersicht (CHF)'), pageOf('Hauswart')]).toEqual([pageOf('Zwischensumme'), pageOf('Zwischensumme')]);
	});
});

// #1284 (Fachreview 1284-1 V-2, V-3): a position split at the day an apartment no longer exists shows each part's
// calculation with the amounts it prints, the key column «je Zeitraum», and once the apartment above the costs
describe('PDF mit aufgehobener Wohnung', () => {
	const before = { start: '2025-01-01', end: '2025-06-30', count: 3, keyShare: '70.00 / 210.00 m²', costs: 1487.67, apartment: 495.89, periodShare: 1, days: 181, total: 181, share: 495.89 };
	const from = { start: '2025-07-01', end: '2025-12-31', count: 2, keyShare: '70.00 / 140.00 m²', costs: 1512.33, apartment: 756.17, periodShare: 0.5, share: 378.09, discontinued: [{ number: '1.03', date: '2025-07-01' }] };
	const line = { category: 'Hauswart', key: 'Pro Fläche (m²)', totalAmount: 3000, apartmentShare: 1252.06, periodShare: 0.6979, segments: [before, from], tenantShare: 873.98 };
	const split = { ...refund, lineItems: [line] };

	// #1312 (Fachreview 1311-1, Wortlaut): ihren Anteil trägt der Vermieter nur, solange sie leer steht; ab dem Tag teilen die übrigen Wohnungen
	// Fachreview 1311-2 V-1: «Berechnung», nicht die Rechnung eines Lieferanten
	it('nennt die aufgehobene Wohnung über der Kostenaufstellung', async () => {
		expect((await textOf(split)).flowing).toContain('Wohnung 1.03 gibt es ab 01.07.2025 nicht mehr. Bis zum 30.06.2025 zählt sie im Verteilschlüssel mit; solange sie leer steht, trägt der Vermieter ihren Anteil. Ab 01.07.2025 werden die Nebenkosten des Gebäudes nur noch auf die übrigen Wohnungen verteilt. Unter den betroffenen Abrechnungspositionen steht die Berechnung je Zeitraum.');
	});

	it.each([
		['fr', 'L’appartement 1.03 n’existe plus dès le 01.07.2025. Jusqu’au 30.06.2025, il compte dans la clé de répartition\u00a0; tant qu’il est vacant, sa part est à la charge du bailleur. Dès le 01.07.2025, les frais accessoires de l’immeuble sont répartis uniquement sur les autres appartements.'],
		['it', 'L’appartamento 1.03 non esiste più dal 01.07.2025. Fino al 30.06.2025 conta nella chiave di riparto; finché è sfitto, la sua quota è a carico del locatore. Dal 01.07.2025 le spese accessorie dell’immobile sono ripartite solo sugli altri appartamenti.'],
		['en', 'Apartment 1.03 no longer exists from 01.07.2025. Up to 30.06.2025, it counts in the distribution key; while it is vacant, the landlord bears its share. From 01.07.2025, the building’s utility costs are distributed only over the other apartments.']
	] as const)('nennt die aufgehobene Wohnung auf %s mit derselben Bedingung', async (language, text) => {
		const pdf = readPdf(Buffer.from(await generateStatementPDFBase64(split, config, language), 'base64'));
		expect(pdf.flowing.replace(/\s+/g, ' ')).toContain(text.replace(/\s+/g, ' '));
	});

	it('zeigt beim Verteilschlüssel «je Zeitraum» statt eines Bruchs', async () => {
		expect((await textOf(split)).flowing).toContain('je Zeitraum, siehe unten');
	});

	it('rechnet jeden Zeitraum nach Tagen oder mit dem Zeitanteil vor', async () => {
		const text = (await textOf(split)).flowing;
		expect(text).toContain('01.01.2025 – 30.06.2025, 3 Wohnungen: 70.00 / 210.00 m² × CHF 1\'487.67 = CHF 495.89 × 181/181 Tage = CHF 495.89');
		expect(text).toContain('01.07.2025 – 31.12.2025, 2 Wohnungen: 70.00 / 140.00 m² × CHF 1\'512.33 = CHF 756.17 × Zeitanteil 50.00 % = CHF 378.09');
	});

	// Code-Review 1284-2 C-3: a mixed key in brackets, as under the invoices of a position (keyFactor)
	it('setzt einen gemischten Schlüssel in Klammern', async () => {
		const mixed = { ...before, keyShare: '70 % × 70.00 / 210.00 m²\n+ 30 % × 1 / 3 Wohnungen' };
		expect((await textOf({ ...split, lineItems: [{ ...line, segments: [mixed] }] })).flowing).toContain('3 Wohnungen: (70 % × 70.00 / 210.00 m² + 30 % × 1 / 3 Wohnungen) × CHF');
	});

	// Fachreview 1301-2 V-1 (persona Dr. Weber P-2): how the part's heating costs come about, as the invoices bill them
	it('rechnet Heizkosten je Zeitraum nach dem Heizprofil vor', async () => {
		const heating = { ...line, category: 'Heizung', heating: true, segments: [{ ...before, days: undefined, total: undefined, profileShare: 50, costs: 500, apartment: 166.67, share: 166.67 }] };
		expect((await textOf({ ...split, lineItems: [heating] })).flowing).toContain(
			'01.01.2025 – 30.06.2025, 3 Wohnungen, 50.00 % der Heizkosten (Rechnungen für diese Tage; eine Rechnung, die auch andere Tage betrifft, nach den Monaten des Heizprofils geteilt): 70.00 / 210.00 m² × CHF 500.00 = CHF 166.67 × Anteil nach Heizprofil 100.00 % = CHF 166.67'
		);
	});
});

// #1301: an apartment with other Fläche and Zimmeranzahl from a day, its values kept with the part (Fachreview 1301-1 V-5)
describe('PDF mit neuer Fläche ab einem Tag', () => {
	const changed = [{ number: '1.02', date: '2025-07-01', area: 140, rooms: 5.5, earlierArea: 70, earlierRooms: 3.5 }];
	const before = { start: '2025-01-01', end: '2025-06-30', count: 3, keyShare: '70.00 / 210.00 m²', costs: 1487.67, apartment: 495.89, periodShare: 1, days: 181, total: 181, share: 495.89 };
	const from = { start: '2025-07-01', end: '2025-12-31', count: 3, keyShare: '70.00 / 280.00 m²', costs: 1512.33, apartment: 378.08, periodShare: 1, days: 184, total: 184, share: 378.08, changed };
	const line = { category: 'Hauswart', key: 'Pro Fläche (m²)', totalAmount: 3000, apartmentShare: 873.97, periodShare: 1, segments: [before, from], tenantShare: 873.97 };
	const note = 'Unter den betroffenen Abrechnungspositionen steht die Berechnung je Zeitraum.';
	const count = (text: string, part: string) => text.split(part).length - 1;

	it('nennt die Wohnung mit ihren Werten vor und ab dem Tag über der Kostenaufstellung', async () => {
		const text = (await textOf({ ...refund, lineItems: [line] })).flowing;
		expect(text).toContain(`Wohnung 1.02 hat ab 01.07.2025 140.00 m² und 5.5 Zimmer, bis zum 30.06.2025 70.00 m² und 3.5 Zimmer. ${note}`);
	});

	// Fachreview 1301-1 V-4: the sentence about the parts once, also with an apartment that no longer exists
	it('erklärt die Zeiträume einmal, auch neben einer aufgehobenen Wohnung', async () => {
		const both = { ...line, segments: [before, { ...from, discontinued: [{ number: '1.03', date: '2025-07-01' }] }] };
		const text = (await textOf({ ...refund, lineItems: [both] })).flowing;
		expect([text.includes('Wohnung 1.03 gibt es ab 01.07.2025 nicht mehr.'), text.includes('Wohnung 1.02 hat ab 01.07.2025'), count(text, note)]).toEqual([true, true, 1]);
	});
});
