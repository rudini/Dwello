# Sven – Bankauszug hochladen (camt), nur Tastatur und Screenreader

Desktop 1440 × 900, nur Tastatur, beurteilt am Accessibility-Tree. Nur angesehen: «Zahlungen übernehmen» nicht gedrückt, nichts gespeichert.

| ID | Schwere | Bildschirm | Befund |
|----|---------|------------|--------|
| P-1 | Minor | Bankauszug hochladen, Zahlungen zum Übernehmen | Der Vorschlag nennt nur «Wohnung A1», nicht das Gebäude (Seepark Residenz). Ich höre «Thomas Weber Abrechnung NK-22222222-2025-0001, 01.01.2025 – 31.12.2025, Wohnung A1 Zahlung über CHF 44.65 vom 21.11.2026». Bei mehreren Gebäuden mit gleichen Wohnungsnummern kann ich so nicht sicher prüfen, ob die richtige Abrechnung gemeint ist. |
| P-2 | Minor | Bankauszug hochladen, Knopf «Zahlungen übernehmen» | Der Knopf heisst nur «Zahlungen übernehmen», ohne Beschreibung. Was danach passiert (welche Abrechnung wird «Bezahlt», wie viele Zahlungen, lässt es sich rückgängig machen), höre ich am Knopf nicht. Ich muss mich an den Einleitungssatz oben auf der Seite erinnern («Festgehalten wird erst, wenn Sie bestätigen»). |
| P-3 | Minor | Bankauszug hochladen, Fehler bei falscher Datei | Die Ablehnung sagt «Laden Sie im E-Banking die Gutschriften als camt-Datei (XML) herunter». Der Hilfetext direkt danach sagt, eine ZIP-Datei gehe auch. Ich höre beide hintereinander (Fehler, dann Hilfe) und weiss nicht, ob ZIP nun erlaubt ist oder nicht. |

## Beobachtungen

- Der Weg ist kurz: In der Liste der Nebenkostenabrechnungen ist «Bankauszug hochladen» der erste Link im Inhalt (20. Tab, nach der Hauptnavigation), noch vor «Abrechnungen erstellen».
- Nach dem Seitenwechsel liegt der Fokus auf dem Seitenanfang (body), der Titel heisst «Bankauszug hochladen - Dwello». Eine Brotkrümelnavigation «Nebenkostenabrechnungen › Bankauszug hochladen» ist vorhanden.
- Das Dateifeld heisst «Datei der Bank Datei auswählen» (das Label und der Text vom Browser selbst laufen zusammen). Die Hilfe (camt.054, ‹Buchungsdetails›, ‹ISO 20022›, ‹XML›, camt.053, ZIP, «Dwello speichert die Datei nicht») ist per aria-describedby angehängt, ich höre sie also beim Fokus auf dem Feld. Sie ist lang, aber verständlich.
- Nach dem Auswählen bleibt der Fokus auf dem Dateifeld, der Dateiname «sven-gutschriften.xml» steht als Text daneben. Ein Tab führt zu «Bankauszug lesen».
- Busy-Zustand: Nach Enter heisst der Knopf «Bitte warten …», ist als deaktiviert gemeldet, behält aber den Fokus (aria-busy). Ein Status meldet «Bitte warten …». Das Dateifeld ist in dieser Zeit deaktiviert. Danach leert sich der Status wieder. Gut.
- Ergebnis: Der Fokus springt auf die Überschrift «Zahlungen zum Übernehmen» (Ebene 2, in einer gleichnamigen Region). Dort höre ich keine Anzahl; erst wenn ich in die Liste gehe, sagt der Screenreader «Liste, 1 Element». Bei einem Treffer stört das nicht.
- Die drei Teile eines Vorschlags (Name, Abrechnung, Zahlung) sind Spans ohne Satzzeichen dazwischen, deshalb laufen «Thomas Weber Abrechnung …» und «Wohnung A1 Zahlung über …» beim Vorlesen zusammen.
- Ein Tab nach der Überschrift führt direkt zu «Zahlungen übernehmen» (48 px hoch, deutlicher Fokusrahmen 3 px). Ein Ankreuzfeld pro Zahlung gibt es nicht: Alle vorgeschlagenen Zahlungen werden zusammen übernommen.
- Der Fokusrahmen der Überschrift «Zahlungen zum Übernehmen» liegt direkt am Text an, ohne Abstand (sehe ich nur im Screenshot, für mich nicht hörbar).
- Falsche Datei (rechnung.pdf): Der Fokus geht zurück auf das Dateifeld, es ist als ungültig markiert (aria-invalid), und die Fehlermeldung ist als erste Beschreibung angehängt: «Diese Datei ist kein Bankauszug im Format camt.053 oder camt.054. Laden Sie im E-Banking … und wählen Sie diese aus.», danach die Hilfe. Das ist so, wie ich es mir wünsche. Ein Live-Bereich meldet den Fehler nicht, das braucht es wegen des Fokuswechsels aber auch nicht.
- Habe ich zuerst die XML-Datei gelesen und danach die PDF-Datei, verschwindet die alte Liste der Vorschläge. Es bleibt nichts Veraltetes stehen, das ich versehentlich übernehmen könnte.
- Zusätzlich ausprobiert: «Bankauszug lesen» ohne Datei ergibt «Wählen Sie die Datei Ihrer Bank aus.», gleich angehängt, und der Fokus geht auf das Dateifeld.
- Das Dateifeld filtert auf .xml und .zip; im Dateidialog des Betriebssystems wäre die PDF-Datei normalerweise ausgeblendet. Ich habe sie trotzdem gewählt, wie mit «Alle Dateien».
- Netzwerk: Die Seite schickt die Datei nur an den eigenen Server (POST `/statements/payment-import?/read`), keine fremden Adressen.

## Aufgabe geschafft: ja

## Aufwand

Etwa 15 Minuten, rund 45 Tastendrücke: von der Liste 20 Tabs und Enter, 21 Tabs bis zum Dateifeld, Leertaste, Datei wählen, Tab, Enter, nach dem Lesen 1 Tab bis «Zahlungen übernehmen». Für die falsche Datei: Umschalt+Tab zurück zum Dateifeld, Leertaste, Datei wählen, Tab, Enter.

## Ablauf

- Vorschlag lesen: Erwartet hatte ich Mieter, Gebäude und Wohnung, wie im Auftrag («Thomas Weber, Seepark Residenz A1»). Gehört habe ich nur «Wohnung A1», ohne Gebäude (P-1).
- Ergebnis nach dem Lesen: Erwartet hatte ich eine Meldung wie «1 Zahlung gefunden». Stattdessen landet der Fokus auf der Überschrift «Zahlungen zum Übernehmen» ohne Anzahl; die Anzahl höre ich erst in der Liste.
- Knopf «Zahlungen übernehmen»: Erwartet hatte ich eine Beschreibung der Folge (z. B. welche Abrechnung als bezahlt gilt). Gehört habe ich nur den Namen (P-2).
- Fehler bei PDF: Erwartet hatte ich eine klare Aussage, welche Dateien gehen. Der Fehler nennt nur XML, die Hilfe direkt danach auch ZIP (P-3).

## Vorschläge

- **P-1:** Liste → «Bankauszug hochladen» → sven-gutschriften.xml wählen → «Bankauszug lesen» → in die Liste gehen. Der Vorschlag liest «… Wohnung A1». Hilfreich: das Gebäude dazunehmen, z. B. «Seepark Residenz, Wohnung A1», und die Teile mit Satzzeichen trennen, damit der Screenreader eine Pause macht («Thomas Weber. Abrechnung …»).
- **P-2:** Gleiche Schritte, dann Tab auf «Zahlungen übernehmen». Hilfreich: ein kurzer sichtbarer Satz direkt vor dem Knopf, am Knopf per aria-describedby angehängt, z. B. «Die Abrechnung von Thomas Weber wird als bezahlt markiert.» bzw. mit der Anzahl, wenn es mehrere sind.
- **P-3:** «Bankauszug hochladen» → rechnung.pdf wählen → «Bankauszug lesen». Hilfreich: den Fehler mit der Hilfe in Einklang bringen, z. B. «… als camt-Datei (XML) oder als ZIP-Datei mit solchen Dateien herunter …».

## Nicht geprüft

- «Zahlungen übernehmen» gedrückt: laut Auftrag nicht erlaubt. Wohin der Fokus danach geht und was angesagt wird, kenne ich deshalb nicht.
- Eine Datei ohne passende Gutschrift (leere Vorschlagsliste) und eine ZIP-Datei: Der Auftrag nennt keine solchen Dateien, ich habe es nicht versucht.
- Ein echter Screenreader (NVDA, VoiceOver): beurteilt habe ich den Accessibility-Tree, die Fokusposition und die Änderungen in den Live-Bereichen. Den Busy-Zustand habe ich sichtbar gemacht, indem ich die Antwort des Servers um 2,5 Sekunden verzögert habe (das Ergebnis blieb unverändert); sonst ist er zu kurz, um ihn zu beobachten.
