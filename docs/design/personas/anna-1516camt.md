# Anna – Zahlung mit der Bankdatei melden (camt-Import), nur anschauen

Persona: Anna, 29, komme nach Monaten zurück und weiss nichts mehr. Desktop 1440 × 900, einige Bildschirme auf dem Handy 390 × 844. Aufgabe: Maria Rossi (Musterhaus Zentrum 3.01) hat ihre Nebenkostenabrechnung 2025 bezahlt; mit der Datei aus dem E-Banking (`anna-gutschriften.xml`) Dwello davon erzählen, prüfen, ob es richtig verbucht würde, vor «Zahlungen übernehmen» aufhören. Nichts gespeichert.

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Minor | Bankauszug hochladen, nach «Bankauszug lesen» | Der Vorschlag sagt nicht, was «Zahlungen übernehmen» mit der Abrechnung macht (wird sie «Bezahlt»? mit welchem Zahlungsdatum?) und nicht, ob die Zahlung den offenen Betrag deckt. Ich musste mir die Nachzahlung CHF 238.10 von der Liste merken und selbst vergleichen. |
| P-2 | Minor | Übersicht («Überfällige Abrechnungen prüfen»), Abrechnung NK-11111111-2025-0004 | Der Weg zur Bankdatei steht nur als Knopf auf der Liste «Nebenkostenabrechnungen». Die Übersicht und die Abrechnung von Maria Rossi sagen nur «markieren Sie die Abrechnung als bezahlt». Ich habe den Knopf zufällig gesehen, weil ich über «Überfällige ansehen» auf die Liste kam. Wäre ich über die Frist «Maria Rossi» direkt in ihre Abrechnung gegangen, hätte ich wohl von Hand «Als bezahlt markieren» gedrückt. |

## Beobachtungen

- Die Seite «Bankauszug hochladen» ist ruhig und verständlich: oben steht, dass Dwello die Gutschriften liest und erst festhält, wenn ich bestätige. Das hat mir die Angst vor dem Hochladen genommen. Gut: «Dwello speichert die Datei nicht.»
- Der Hilfetext am Feld nennt «camt.054», «Buchungsdetails», «ISO 20022», «XML». Meine Datei heisst «…gutschriften.xml», also passt «XML» und «Gutschriften». Was «camt.054» ist, weiss ich nicht, musste ich aber auch nicht wissen.
- «QR-Referenz» im Einleitungstext ist für mich ein Fremdwort; ich habe es nicht gebraucht, aber nicht verstanden, warum die Zahlung zu Maria Rossi gehört. Dass es die Nummer auf dem Einzahlungsschein der Abrechnung ist, steht nirgends.
- Der Knopf heisst «Bankauszug hochladen», meine Datei ist aber eine Gutschriften-Datei, kein Kontoauszug. Der Text darunter klärt das, der Knopfname allein hätte mich zögern lassen.
- Ohne Datei «Bankauszug lesen» gedrückt: klare Meldung «Wählen Sie die Datei Ihrer Bank aus.» direkt am Feld.
- Nach dem Lesen: Vorschlag mit Name, Abrechnungsnummer, Periode, Wohnung, «Zahlung über CHF 238.10 vom 25.11.2026». Betrag und Abrechnung stimmen mit der Liste (Nachzahlung CHF 238.10, Wohnung 3.01). «Bankauszug lesen» wird danach zum zweiten Knopf, «Zahlungen übernehmen» ist der einzige Hauptknopf. Der Fokus springt auf die Überschrift «Zahlungen zum Übernehmen».
- Es gibt keinen Knopf «Abbrechen» und keine Möglichkeit, einen einzelnen Vorschlag abzuwählen; bei einer Zahlung störte mich das nicht. Ob die Datei weitere Gutschriften enthielt, die Dwello nicht zuordnen konnte, sagt die Seite nicht (meine hatte nur eine).
- Handy 390 × 844: kein seitliches Scrollen (Breite 390), «Zahlungen übernehmen» 48 px hoch, alles gut lesbar. Die Brotkrümel brechen auf zwei Zeilen um («Nebenkostenabrechnungen ›» / «Bankauszug hochladen») direkt über der gleichlautenden Überschrift, das wirkt doppelt.
- Übersicht: «1 Nebenkostenabrechnung ist über der Zahlungsfrist», gleich daneben bei «Fristen» und im Zähler aber 6 Überfällige (später 5). Das hat mich verunsichert, wie viele es nun sind (andere Personas ändern gleichzeitig Daten, aber auf derselben Seite zur selben Zeit passte es nicht).
- Abrechnung von Maria Rossi, «Verlauf»: «Erstellt 05.12.2026», aber «Versendet 04.11.2026», also vor dem Erstellen versendet (Demodaten).
- Hilfe, «Zahlungen und Mahnungen»: «Geht eine Zahlung ein, wählen Sie in der Abrechnung «Als bezahlt markieren».» Den Bankauszug erwähnt die Hilfe nicht.
- Auf dem Desktop fehlen in der ganzseitigen Ansicht unten in der Seitenleiste «Heizprofile» und «Hilfe» (sie reicht nur bis «Verteilschlüssel»), auf der Übersicht sind sie da.

## Aufgabe geschafft: ja

Weg gefunden, Datei hochgeladen und gelesen, Vorschlag geprüft: Dwello würde CHF 238.10 vom 25.11.2026 der Abrechnung NK-11111111-2025-0004 von Maria Rossi (Wohnung 3.01) zuordnen, das ist richtig. Vor «Zahlungen übernehmen» aufgehört. Was danach genau mit dem Status passiert, weiss ich nur vermutungsweise (P-1).

## Aufwand

Etwa 6 Minuten, 6 Schritte: Übersicht → «Überfällige ansehen» → «Bankauszug hochladen» → Datei auswählen → «Bankauszug lesen» → Vorschlag lesen. Dazu ein Umweg in die Abrechnung von Maria Rossi und in die Hilfe.

## Ablauf

- Übersicht: erwartet einen Hinweis «Zahlung mit Bankdatei erfassen» oder ähnlich. Gesehen: nur «markieren Sie die Abrechnung als bezahlt» und den Link «Überfällige ansehen»; unter «Häufige Arbeiten» nur «Rechnungen hochladen» (das sind die Rechnungen der Lieferanten, nicht meine Datei).
- Abrechnung NK-11111111-2025-0004: erwartet, hier die Zahlung erfassen zu können, auch mit der Datei. Gesehen: «Als bezahlt markieren» und «Mahnung senden», kein Hinweis auf die Bankdatei.
- Liste «Überfällig»: erwartet nur die Liste. Gesehen: oben rechts «Bankauszug hochladen» – erst der Text auf der nächsten Seite hat bestätigt, dass meine Gutschriften-Datei gemeint ist.
- Vorschlag: erwartet einen Satz wie «Die Abrechnung wird als bezahlt markiert» und einen Vergleich mit der Nachzahlung. Gesehen: nur die Zahlung selbst (P-1).

## Vorschläge

- **P-1:** Übersicht → «Überfällige ansehen» → «Bankauszug hochladen» → `anna-gutschriften.xml` wählen → «Bankauszug lesen». Der Vorschlag zeigt «Zahlung über CHF 238.10 vom 25.11.2026», aber nicht den offenen Betrag und nicht die Folge. Hilfreich: im Eintrag «Nachzahlung CHF 238.10 – vollständig bezahlt» und über dem Knopf ein Satz wie «Dwello markiert diese Abrechnungen als bezahlt, mit dem Datum der Gutschrift.»
- **P-2:** Übersicht, Karte «Überfällige Abrechnungen prüfen», und Abrechnung NK-11111111-2025-0004 öffnen: kein Wort von der Bankdatei. Hilfreich: im Text der Übersicht «… markieren Sie die Abrechnung als bezahlt oder laden Sie die Datei Ihrer Bank hoch» mit Link auf «Bankauszug hochladen», und auf der Abrechnung neben «Als bezahlt markieren» derselbe Hinweis; ebenso in der Hilfe unter «Zahlungen und Mahnungen».

## Nicht geprüft

- «Zahlungen übernehmen»: laut Auftrag nicht gedrückt, daher nicht gesehen, ob die Abrechnung danach «Bezahlt» zeigt und welches Zahlungsdatum sie bekommt.
- Eine Datei, die nichts zuordnen kann, eine falsche Datei oder eine ZIP-Datei: nicht Teil meiner Aufgabe, nicht versucht.
- Anderer Sprachen und dunkle Darstellung: nicht angeschaut.

Screenshots und Skripte: `/tmp/claude-0/s/153335224647/scratchpad/anna-1516camt/` (01-uebersicht, 02-ueberfaellige, 03-rossi, 04-import-leer, 05-ohne-datei, 06-vorschlag, 07-mobil-liste, 08-mobil-vorschlag).
