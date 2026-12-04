# Dr. Weber – Mietzinsdepot (Runde 1518)

Persona: Dr. Weber, 52, Desktop 1440 × 900, Maus. Gebäude «Alpenblick», Mietvertrag Laura Keller, Wohnung 0.01 (Nettomiete CHF 1'350, Akonto CHF 190, Zusatzmiete CHF 50, Monatlich total CHF 1'590, Vertragsbeginn 01.11.2022, unbefristet).

Skripte und Screenshots: `/tmp/claude-0/s/563979266289/scratchpad/weber-1518/`.

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Major | Mietvertrag › Dialog «Mietzinsdepot» | Ein ungültiges Datum bei «Einbezahlt am» (31.02.2022) wird am Feld als Fehler gemeldet («Dieses Datum gibt es nicht …»), «Mietzinsdepot speichern» speichert aber trotzdem: Der Dialog schliesst, die Meldung «Das Mietzinsdepot von Laura Keller ist gespeichert.» erscheint, und das Datum fehlt stillschweigend (ein zuvor gespeichertes Datum wird dabei gelöscht). Ich hätte geglaubt, das Einzahlungsdatum sei festgehalten. |
| P-2 | Minor | Dialog «Mietzinsdepot» und Mietvertrag | Der Hinweis zum Höchstbetrag rechnet mit «dreimal das heutige Monatlich total». Massgebend für Art. 257e Abs. 2 OR ist der Mietzins bei Vereinbarung der Sicherheit (hier Vertragsbeginn 2022), nicht der heutige. Ebenso sagt der Text nicht, dass Dwello Akonto, Pauschale und Zusatzmiete mitzählt (ob Nebenkosten zu den «Monatszinsen» gehören, ist in der Lehre umstritten). Nach einer Mietzinsänderung zeigt Dwello eine falsche Grenze. |
| P-3 | Minor | Mietvertrag, Abschnitt «Mietzinsdepot» | Bei einem gespeicherten Depot über der Grenze (CHF 9'540) steht nur «Prüfen Sie den Betrag.» Die rechtliche Folge fehlt: Der Teil über drei Monatszinsen ist nicht geschuldet, der Mieter kann ihn zurückfordern. Ein Vermieter weiss nicht, was er tun soll. |
| P-4 | Minor | Dialog «Mietzinsdepot», Stand «Freigabe beantragt» / «Freigegeben» | Die Erklärungen sind sachlich nicht falsch, aber unvollständig: Die Bank gibt das Depot nur mit Zustimmung beider Parteien, gestützt auf einen rechtskräftigen Zahlungsbefehl oder ein Urteil heraus, oder dem Mieter allein, wenn der Vermieter binnen eines Jahres nach Mietende keinen Anspruch geltend gemacht hat (Art. 257e Abs. 3 OR). «Freigegeben» sagt nicht, an wen (Mieter, Vermieter, aufgeteilt). Wer das nicht weiss, setzt «Freigabe beantragt» und wartet. |
| P-5 | Minor | Dialog «Mietzinsdepot» | Wechsle ich von «Freigabe beantragt» (am 01.12.2026) auf «Freigegeben», ist «Freigegeben am» mit dem Antragsdatum vorausgefüllt, und das Antragsdatum ist danach weg (nur noch «Freigegeben am 01.12.2026»). Risiko, ein falsches Freigabedatum zu übernehmen; der Verlauf geht verloren. |
| P-6 | Minor | Dialog «Mietzinsdepot» | «Freigegeben» (und «Freigabe beantragt») lässt sich bei einem laufenden, unbefristeten Mietvertrag ohne jeden Hinweis speichern. Eine Freigabe während laufender Miete ist die Ausnahme; ein Hinweis «Der Mietvertrag läuft noch» würde einen Fehlklick abfangen. |
| P-7 | Minor | Dialog und Mietvertrag | Ein Einzahlungsdatum in der Zukunft (25.10.2027) wird ohne Hinweis gespeichert; auf dem Mietvertrag steht danach nur «Hinterlegt» ohne Datum, obwohl der Bearbeiten-Dialog 25.10.2027 enthält. Was gespeichert ist und was angezeigt wird, weicht ab. |

## Beobachtungen

- Der Höchstbetrag-Hinweis erscheint live beim Tippen und ist genau an der Grenze korrekt: CHF 4'770.00 kein Hinweis, CHF 4'770.05 Hinweis. Nachgerechnet: 3 × 1'590 = 4'770. Die Gesetzesstelle (Art. 257e Abs. 2 OR) und die Einschränkung «Bei Wohnräumen» stimmen; «Sie können das Mietzinsdepot trotzdem speichern» ist klar.
- Die CHF 4'500 von Laura Keller liegen unter Dwellos Grenze (Brutto), aber über dreimal der Nettomiete (3 × 1'350 = 4'050). Wer die Grenze netto auslegt, bekäme hier keinen Hinweis; deshalb ist die Offenlegung der Berechnungsgrundlage (P-2) wichtig.
- Sechs Monatsmieten: bei 6 × netto (8'100) und 6 × brutto (9'540) zeigt Dwello im Dialog und danach auf dem Mietvertrag denselben Hinweis mit CHF 4'770.00.
- «Hinterlegt: Das Geld liegt bei der Bank auf den Namen des Mieters.» stimmt mit Art. 257e Abs. 1 OR überein.
- Betrag 0 wird mit «Geben Sie den Betrag des Mietzinsdepots ein, zum Beispiel 2850.» abgelehnt; «4'500» mit Apostroph wird richtig als 4'500.00 übernommen.
- «Beantragt am» ist bei «Freigabe beantragt» Pflicht, die Fehlermeldung ist klar.
- Der Bestätigungsdialog «Mietzinsdepot entfernen» nennt die Folge richtig («Bei der Bank ändert sich nichts.»). Nicht ausgelöst.
- Das Beispiel «31.12.2026» beim Einzahlungsdatum liegt fast in der Zukunft; für ein Datum, das in der Vergangenheit liegt, wirkt es seltsam.
- Die Mietvertragsliste und die Mieterseite zeigen das Depot nicht; nur der Mietvertrag selbst.
- Die Hilfe (/help) erwähnt das Mietzinsdepot nicht.
- Datenexport: `tabellen/mietverträge.csv` enthält Mietzinsdepot, Bank, Konto- oder Depotnummer, Einbezahlt am, Stand und «Freigabe beantragt oder freigegeben am»; `daten.json` hat beim Mietvertrag `deposit` mit denselben Angaben. Die README.txt im ZIP erklärt diese Spalten nicht. `protokoll.csv` ist leer: keine meiner Änderungen am Depot ist protokolliert.

## Aufgabe geschafft: ja

Endstand geprüft: CHF 4'500.00, PostFinance, CH12 0900 0000 1234 5678 9, «Hinterlegt seit 25.10.2022».

## Aufwand

Etwa 30 Minuten, rund 15 Durchläufe (Erfassen, Grenzwerte, Datumsprüfungen, drei Stände, sechs Monatsmieten, Export).

## Ablauf

- Datum 31.02.2022 eingetippt, gespeichert. Erwartet: Dialog bleibt offen, Fehler am Feld. Gesehen: Fehler am Feld, aber Speichern geht durch, Erfolgsmeldung, Datum fehlt (P-1).
- Datum 25.10.2027 gespeichert. Erwartet: Hinweis «liegt in der Zukunft» oder zumindest Anzeige des Datums. Gesehen: kein Hinweis, Mietvertrag zeigt nur «Hinterlegt» (P-7).
- Von «Freigabe beantragt» auf «Freigegeben» gewechselt. Erwartet: leeres «Freigegeben am», Antragsdatum bleibt erhalten. Gesehen: vorausgefülltes Antragsdatum, das danach verschwunden ist (P-5).
- Höchstbetrag: erwartet eine Grenze auf Basis des Mietzinses bei Vertragsabschluss. Gesehen: «dreimal das heutige Monatlich total» (P-2).
- Sechs Monatsmieten gespeichert. Erwartet: Hinweis mit Folge (Rückforderung des Überschusses). Gesehen: «Prüfen Sie den Betrag.» (P-3).

## Vorschläge

- **P-1:** Mietvertrag Laura Keller › «Mietzinsdepot bearbeiten» › «Einbezahlt am» 31.02.2022 tippen, Tab › «Mietzinsdepot speichern». Ein Feld mit Fehler muss das Speichern verhindern (Dialog bleibt offen, Fokus aufs Feld), wie beim leeren «Betrag».
- **P-2:** Dialog, Betrag 4770.05. Text etwa: «… höchstens drei Monatszinse … Dwello rechnet mit dem Monatlich total inklusive Nebenkosten (CHF 1'590.00 × 3 = CHF 4'770.00). Massgebend ist der Mietzins bei Abschluss des Mietvertrags; hat er sich seither geändert, rechnen Sie mit dem damaligen.» Fachlich durch `fach-reviewer` klären lassen, ob brutto oder netto die Grundlage sein soll.
- **P-3:** Betrag 9540 speichern. Ergänzen: «Den Teil über dieser Grenze schuldet der Mieter nicht; er kann ihn zurückverlangen.»
- **P-4:** Dialog, Stand-Optionen. Bei «Freigabe beantragt» ergänzen, dass die Bank nur mit Unterschrift beider Parteien, einem rechtskräftigen Zahlungsbefehl oder Urteil freigibt, bzw. dem Mieter allein ein Jahr nach Mietende ohne Anspruch des Vermieters. Bei «Freigegeben» angeben, an wen (oder ein Feld dafür).
- **P-5:** «Freigabe beantragt» mit 01.12.2026 speichern, dann «Freigegeben» wählen. «Freigegeben am» leer lassen und das Antragsdatum getrennt behalten.
- **P-6:** Laufender Mietvertrag, Stand «Freigegeben» wählen. Hinweis am Feld: «Der Mietvertrag läuft noch. Freigegeben wird das Depot normalerweise nach dem Auszug.»
- **P-7:** «Einbezahlt am» 25.10.2027 speichern. Ein Datum in der Zukunft ablehnen oder warnen; und was gespeichert ist, auch anzeigen.

## Nicht geprüft

- Hinweis bei einem beendeten Mietvertrag (Mietende, Jahresfrist nach Art. 257e Abs. 3 OR): Ich hätte das Enddatum von Laura Kellers Vertrag setzen müssen, was die Aufgabe nicht verlangt und den Endzustand verändert hätte.
- Geschäftsräume (keine Höchstgrenze): Die Demo-Daten im Gebäude Alpenblick bieten keinen Geschäftsraum, den ich hätte benutzen dürfen.
- Wie der Hinweis rechnet, wenn sich die Miete im Lauf des Vertrags geändert hat: Kein Mietzinsverlauf im Alpenblick, den ich ohne Eingriff in den Vertrag hätte prüfen können.
- Mobile Ansicht und andere Sprachen: nicht Teil meines Profils.
