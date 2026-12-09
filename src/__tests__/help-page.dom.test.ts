import { describe, it, expect, vi } from 'vitest';
import HelpPage from '../routes/help/+page.svelte';
import { navGroups } from '$lib/ui/navigation';
import { allByTestId, byTestId, show } from './helpers/dom';

// an own installation without a session: no demo, no operator
const own = { user: null, demo: false, contact: null };
const section = (title: string) =>
	allByTestId('page-section').find((s) => s.querySelector('h2')?.textContent === title);

describe('Hilfe', () => {
	it('nennt die Bereiche mit den Namen der Hauptnavigation', () => {
		show(HelpPage, { data: own });

		const text = document.body.textContent ?? '';
		const names = navGroups
			.flatMap((g) => g.items.map((i) => i.label))
			.filter((l) => l !== 'Hilfe');
		for (const name of names) expect(text).toContain(`«${name}»`);
		for (const old of ['«Verträge»', '«Abrechnungen»', '«Konfiguration»'])
			expect(text).not.toContain(old);
	});

	// Kosten über mehrere Jahre mit dem Jahr der Beispiele der Datumsfelder (#250, #254)
	it('erklärt Kosten über mehrere Jahre und den Boiler in der Wohnung', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2027-03-01T10:00:00Z'));
		try {
			show(HelpPage, { data: own });

			const invoices = section('Rechnungen erfassen')!.textContent;
			expect(invoices).toContain('Geben Sie dann 01.04.2027 bis 31.03.2032 ein.');
			expect(invoices).toContain('Bei einem Boiler in der Wohnung ist das umstritten');
			// das Glossar widerspricht dem Absatz nicht (Personas Dr. Weber P-1, Helga P-4)
			expect(section('Begriffe kurz erklärt')!.textContent).toContain(
				'Ohne Leistungszeitraum bestimmt das Rechnungsdatum, in welche Abrechnungsperiode eine Rechnung fällt. Mit Leistungszeitraum zählen dessen Tage in der Abrechnungsperiode.'
			);
		} finally {
			vi.useRealTimers();
		}
	});

	it('erklärt die Fachbegriffe in einfachen Worten', () => {
		show(HelpPage, { data: own });

		const glossary = section('Begriffe kurz erklärt');
		expect([...(glossary?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent)).toEqual([
			'Abrechnungsperiode',
			'Akonto',
			'Nettomiete',
			'Zusatzmiete',
			'Verteilschlüssel',
			'Heizprofil',
			'Verwaltungspauschale',
			'Mietstage',
			'Umlagefähig',
			'Saldo',
			'Erledigt', // #448: no payment, unlike «Bezahlt» (personas dr-weber-448 P-2, anna-448 P-4)
			'Zahlungsfrist',
			'Mahnung',
			'Korrespondenzkanal',
			'Mietstatus',
			'Befristet / Unbefristet',
			'Kündigungstermin',
			'Kündigungsfrist',
			'Manuell überschrieben'
		]);
		expect(glossary?.textContent).toContain('Ist der Saldo positiv, zahlt der Mieter nach');
		// personas dr-weber-448 P-2, anna-448 P-4: a carried-over amount is not paid yet
		expect(glossary?.textContent).toContain('Ein übertragener Betrag ist damit noch nicht bezahlt');
		expect(glossary?.textContent).toContain(
			'auf 5 Rappen gerundet, nur zugunsten des Mieters: Eine Nachzahlung wird ab-, eine Rückerstattung aufgerundet.'
		);
		expect(glossary?.textContent).toContain(
			'Die Abgeltung Ihres Aufwands für die Nebenkostenabrechnung: ein Prozentsatz der eigenen Nebenkosten jedes Mieters. Nur zulässig, wenn im Mietvertrag vereinbart; das tragen Sie beim Mietvertrag ein. Üblich sind bis 3 %'
		);
		expect(glossary?.textContent).not.toContain('Satz und Verteilschlüssel');
		for (const word of ['Nachzahlung', 'Rückerstattung', 'Vermietet ab …', 'Gesperrt'])
			expect(glossary?.textContent).toContain(word);
	});

	// wie das Glossar «Rechnungsdatum» und «Leistungszeitraum»; gleicher Wortlaut wie PR #289 (#67)
	it('sagt, wann das Rechnungsdatum die Abrechnungsperiode bestimmt', () => {
		show(HelpPage, { data: own });
		const glossary = section('Begriffe kurz erklärt')!.textContent;
		expect(glossary).toContain(
			'Ohne Leistungszeitraum bestimmt das Rechnungsdatum, in welche Abrechnungsperiode eine Rechnung fällt. Mit Leistungszeitraum zählen dessen Tage in der Abrechnungsperiode.'
		);
	});

	// Fachreview #69 (M-1, M-2, V-1 bis V-5): die Begriffe sagen, was Glossar und Gesetz sagen
	it('erklärt die Begriffe so, wie Glossar und Mietrecht sie verstehen', () => {
		show(HelpPage, { data: own });
		const glossary = section('Begriffe kurz erklärt')!.textContent;
		for (const said of [
			// Wie der Vertragshinweis der Kategorien (#292, Code-Review C-1)
			'Bezahlen muss der Mieter diese Kosten nur, wenn der Mietvertrag jede dieser Kostenarten einzeln nennt.',
			'eine einzelne Rechnung einer umlagefähigen Kategorie können Sie davon ausnehmen',
			'zu einer versendeten Abrechnung mit Nachzahlung',
			'nach einer eigenen schriftlichen Zahlungsfrist von mindestens 30 Tagen',
			'Zieht ein Mieter während der Abrechnungsperiode ein oder aus, teilt Dwello seine Heizkosten so nach Monaten',
			'bei Heizkosten mit Heizprofil den Anteil seiner Monate',
			'Bei einer Rückerstattung ist es das Datum, bis zu dem Sie ihm den Betrag überweisen («Rückerstattung bis»).',
			'Üblich sind bis 3 %; ein höherer Satz muss Ihrem tatsächlichen Aufwand entsprechen (Art.\u00a04\u00a0Absatz\u00a03\u00a0VMWG).',
			// #447 (decided in #402, point 6): the Saldo of a berichtigte Abrechnung, as the glossary row
			'minus seine Akontobeiträge, plus eine übertragene Nachzahlung bzw. minus eine übertragene Rückerstattung der vorherigen Abrechnung; bei einer berichtigten Abrechnung zusätzlich minus, was er auf die ersetzten Abrechnungen schon bezahlt hat (plus, was Sie ihm schon zurückerstattet haben).'
		])
			expect(glossary).toContain(said);
		for (const old of [
			'Wechselt der Mieter',
			'Leerstand',
			'lässt sich pro Rechnung anpassen',
			'etwa 3 %'
		])
			expect(glossary).not.toContain(old);
	});

	// Inhaltsverzeichnis mit eigenem Einstieg in die Begriffe (#109)
	it('beginnt mit einem Inhalt, der zu jedem Abschnitt und zu den Begriffen führt', () => {
		show(HelpPage, { data: own });
		const links = [...byTestId('help-contents')!.querySelectorAll('a')];
		const sections = allByTestId('page-section');
		expect(links.map((a) => a.textContent?.trim())).toEqual(
			sections.map((s) => s.querySelector('h2')?.textContent)
		);
		expect(links.map((a) => a.getAttribute('href'))).toEqual(sections.map((s) => `#${s.id}`));
		expect(links.at(-1)?.getAttribute('href')).toBe('#glossary');
		// der Inhalt steht vor dem ersten Abschnitt
		expect(
			byTestId('help-contents')!.compareDocumentPosition(sections[0]) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('erklärt die beiden geführten Abläufe Schritt für Schritt', () => {
		show(HelpPage, { data: own });

		const contract = section('Mieter und Mietverträge verwalten')?.textContent;
		expect(contract).toContain('«Mietvertrag erfassen»');
		expect(contract).toContain('Mieter, Wohnung, Vertragsdauer, Miete und Prüfen');
		expect(contract).toContain('Auf der Seite eines Mieters laden Sie unter «Dokument hochladen» Dateien hoch');
		const statements = section('Nebenkostenabrechnungen erstellen')?.textContent;
		expect(statements).toContain('«Abrechnungen erstellen»');
		expect(statements).toContain(
			'Abrechnungsperiode, Gebäude, Heizprofil und Verwaltungspauschale, Vorschau und Erstellen'
		);
	});

	it('nennt das Hochladen mehrerer Rechnungen (Persona Anna)', () => {
		show(HelpPage, { data: own });
		expect(section('Rechnungen erfassen')?.textContent).toContain(
			'Mehrere Rechnungen auf einmal: Wählen Sie unter «Rechnungen» «Rechnungen hochladen». Die KI liest die Dateien aus, und Sie prüfen die Angaben, bevor Dwello die Rechnungen erstellt.'
		);
	});

	// #86: per E-Mail sendet Dwello selbst, per Brief stellt der Verwalter das PDF zu
	it('sagt, wie eine Abrechnung je nach Korrespondenzkanal zum Mieter kommt', () => {
		show(HelpPage, { data: own });

		const text = section('Nebenkostenabrechnungen erstellen')?.textContent;
		expect(text).toContain(
			'Wünscht der Mieter Korrespondenz per E-Mail, sendet Dwello die Abrechnung mit «Per E-Mail senden» als PDF und legt sie unter «Dokumente» ab.'
		);
		expect(text).toContain(
			'Für einen Brief stellen Sie dem Mieter das PDF selbst zu und wählen am selben Tag «Als versendet markieren».'
		);
		expect(text).not.toContain('nicht selbst');
	});

	// #675 F2, F3: «Mehr zur Demo» leads here; the full notice, one's own installation through the operator
	it('erklärt in der Demo unter «Öffentliche Demo» die Demo vollständig', () => {
		show(HelpPage, { data: { ...own, demo: true, contact: 'betrieb@muster-hosting.ch' } });
		const demo = section('Öffentliche Demo');
		expect(demo?.id).toBe('demo');
		for (const said of [
			'Alle Besucher sehen und ändern dieselben Daten.',
			'Probieren Sie alles aus',
			'Fragen Sie dafür den Betreiber dieser Demo: betrieb@muster-hosting.ch.'
		])
			expect(demo?.textContent).toContain(said);
		// #1533 (Fachreview 1527-2 R-7): visitors are Verwalter and do not open «KI»
		expect(demo?.textContent).not.toContain('API-Schlüssel');
		expect(byTestId('help-contents')!.querySelector('a')?.getAttribute('href')).toBe('#demo');
	});

	it('hat in einer eigenen Installation keinen Abschnitt zur Demo', () => {
		show(HelpPage, { data: own });
		expect(section('Öffentliche Demo')).toBeUndefined();
		expect(document.getElementById('demo')).toBeNull();
	});
});
