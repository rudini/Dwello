# Dr. Weber: Bankauszug hochladen (camt), Runde 1516

Persona: Dr. Weber, 52, Desktop 1440 × 900, Maus. App: Persona-Stack http://localhost:3300 (Demo-Daten). Nur angesehen: «Zahlungen übernehmen» nicht gedrückt, nichts gespeichert, auch nicht unter Einstellungen. Der Dialog «Als bezahlt markieren» bei Pierre Dubois wurde nur geöffnet und mit Escape geschlossen.

Bankdatei: `weber-gutschriften.xml` mit drei Gutschriften:

| Ref. Bank | Buchung | Betrag | QR-Referenz |
|---|---|---|---|
| PF-W-1 | 12.11.2026 | CHF 200.00 | Abrechnung Pierre Dubois NK-11111111-2025-0003 (offen CHF 142.35) |
| PF-W-2 | 01.11.2026 | CHF 50.00 | Abrechnung Marco Bernasconi NK-22222222-2025-0004 (offen CHF 185.95, Abrechnungsdatum 04.11.2026) |
| PF-W-3 | 13.11.2026 | CHF 35.00 | keine |

## Befunde

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Major | Bankauszug hochladen, nach dem Lesen | «2 Gutschriften nicht zugeordnet» nennt nur die Anzahl. Welche Gutschriften das sind (Betrag, Buchungsdatum, Referenz) und warum jede nicht zugeordnet wurde, steht nirgends. Die CHF 200.00 von Pierre Dubois hat seine QR-Referenz, Dwello erkennt also die Abrechnung, sagt es aber nicht. Mit «Prüfen Sie diese im E-Banking» muss ich die zwei aus allen Gutschriften selbst heraussuchen. Übersehe ich sie, bleibt Pierre Dubois «Überfällig», und ich mahne einen Mieter, der mehr als genug bezahlt hat. |
| P-2 | Minor | Bankauszug hochladen, Erklärtext unter «nicht zugeordnet» | «… und höchstens bis zum offenen Betrag» lese ich zuerst so: Dwello übernimmt von CHF 200.00 die CHF 142.35 und lässt den Rest liegen. Erst der nächste Satz («über mehr als den offenen Betrag» ist nicht zugeordnet) sagt, dass eine Überzahlung ganz liegen bleibt. Die beiden Sätze passen nicht zusammen. |
| P-3 | Minor | Bankauszug hochladen, Vorschlag Marco Bernasconi | Der Hinweis «Gebucht vor dem Abrechnungsdatum vom 04.11.2026» sagt nicht, warum das wichtig ist. Vermutlich kann eine Zahlung vor der Abrechnung nicht für diese Abrechnung sein, sondern z. B. für Miete oder Akonto. Dazu kann ich den Vorschlag nicht einzeln abwählen: Es gibt nur «Zahlungen übernehmen» für alle Vorschläge zusammen. Habe ich mehrere Vorschläge und nur einer ist fraglich, muss ich alle übernehmen oder keinen. |
| P-4 | Minor | Bankauszug hochladen, Erklärtext | «… halten Sie die Zahlung auf der Abrechnung fest»: Auf der Abrechnung heisst die Schaltfläche «Als bezahlt markieren». Dass ich dort auch einen Teilbetrag eintragen kann (im Dialog, Feld «Bezahlter Betrag»), sagt die Upload-Seite nicht. Bei Pierre Dubois (CHF 200.00 eingegangen, CHF 142.35 offen) weiss ich nicht, ob ich 200.00 oder 142.35 eintragen soll und was mit den CHF 57.65 zu viel geschieht. |
| P-5 | Minor | Einstellungen › Absender und Konto, Hilfe bei IBAN | «Zahlungen darauf ordnet Dwello aus dem Bankauszug selbst den Abrechnungen zu.» Das ist zu stark: Die Upload-Seite sagt richtig, dass Dwello nur vorschlägt und erst festhält, wenn ich bestätige. Der Satz sagt auch nicht, wo der Bankauszug hochgeladen wird (Nebenkostenabrechnungen › «Bankauszug hochladen»). Woran ich eine QR-IBAN erkenne und ob meine erfasste IBAN eine ist, sagt die Seite auch nicht. |

## Beobachtungen

- Nachgerechnet, korrekt: Marco Bernasconi CHF 185.95 − CHF 50.00 = CHF 135.95 («offen bleiben CHF 135.95»). Das Buchungsdatum 01.11.2026 liegt vor dem Abrechnungsdatum 04.11.2026: Der Hinweis stimmt. Pierre Dubois: CHF 200.00 > CHF 142.35, nicht übernommen (Überzahlung CHF 57.65). Die CHF 35.00 ohne Referenz sind nicht zugeordnet. Die Zahl 2 stimmt also.
- Beide Abrechnungen (Pierre Dubois, Marco Bernasconi) zeigen das Abrechnungsdatum 04.11.2026, die Zahlungsfrist 04.12.2026 und den Status «Überfällig» (heute 05.12.2026). Das passt.
- Der Vorschlag sagt nicht, was nach dem Übernehmen gilt: dass die Abrechnung von Marco Bernasconi mit CHF 135.95 «Überfällig» bleibt und ich weiter mahnen kann, und welches Datum als «Bezahlt am» gespeichert wird (vermutlich das Buchungsdatum 01.11.2026). «Dwello speichert die Datei nicht» ist klar. Was Dwello stattdessen von jeder Gutschrift speichert (Betrag, Datum, Referenz der Bank?), steht nicht da.
- Der Vorschlag ist kein Link zur Abrechnung. Um sie zu prüfen, muss ich sie in der Liste suchen.
- «Zahlungen übernehmen» steht im Plural, auch wenn es nur einen Vorschlag gibt. «Festgehalten wird erst, wenn Sie bestätigen»: Eine Schaltfläche «Bestätigen» gibt es nicht. Gemeint ist «Zahlungen übernehmen».
- Der Einleitungstext der Upload-Seite sagt nicht, dass nur QR-Rechnungen mit QR-IBAN eine QR-Referenz tragen. Wer eine normale IBAN erfasst hat, erfährt es erst unter Einstellungen.
- «Bankauszug lesen» ohne Datei: Die Meldung «Wählen Sie die Datei Ihrer Bank aus.» steht am Feld. Gut.
- Die Hilfe zum Dateiformat (camt.054, ‹Buchungsdetails›, ‹ISO 20022›, ‹XML›, camt.053, ZIP) ist verständlich und vollständig.
- Ausserhalb der Aufgabe: In der Abrechnung von Marco Bernasconi hat die Gartenpflege (Jahresabonnement 07/2024–06/2025) den Zeitanteil «181/181 Tage», alle anderen Kategorien «365/365 Tage». Das kann eine Abgrenzung sein, ist aber für mich nicht erklärt.
- In der Abrechnungsansicht blieb die Adresszeile beim Öffnen einer Abrechnung aus der Liste auf `/statements` (laut Skript). Ich habe das nicht weiter verfolgt.

## Aufgabe geschafft: ja

Alles gelesen und nachgerechnet, ohne zu speichern.

## Aufwand

Etwa 15 Minuten, 6 Skriptläufe: Liste, zwei Abrechnungen, Upload vorher und nachher, leerer Upload und Dialog «Als bezahlt markieren», Einstellungen › Absender und Konto.

## Ablauf

- Datei gelesen. Erwartet: Ein Vorschlag (Marco Bernasconi) und darunter die beiden nicht zugeordneten Gutschriften, je mit Betrag, Datum und Grund (Pierre Dubois: «mehr als offen»; CHF 35.00: «ohne QR-Referenz»). Gesehen: Nur «2 Gutschriften nicht zugeordnet» und ein allgemeiner Text mit allen möglichen Gründen (P-1).
- Vorschlag Marco Bernasconi. Erwartet: Bei «vor dem Abrechnungsdatum» eine Begründung und eine Möglichkeit, nur diesen Vorschlag auszulassen. Gesehen: Nur der Hinweis, «trotzdem» übernehmen zu können, und keine Auswahl (P-3).
- Erklärtext «höchstens bis zum offenen Betrag». Erwartet: Teilübernahme bis CHF 142.35. Gesehen: Pierre Dubois ganz nicht zugeordnet (P-2).
- Hilfe bei IBAN. Erwartet: «Dwello schlägt … vor». Gesehen: «ordnet … selbst … zu» (P-5).

## Vorschläge

- **P-1:** Nebenkostenabrechnungen › «Bankauszug hochladen», die Datei `weber-gutschriften.xml` wählen, «Bankauszug lesen». Die nicht zugeordneten Gutschriften einzeln auflisten: Betrag, Buchungsdatum, Referenz der Bank oder QR-Referenz und der Grund. Zum Beispiel: «CHF 200.00 vom 12.11.2026, Abrechnung NK-11111111-2025-0003 (Pierre Dubois): mehr als der offene Betrag von CHF 142.35», «CHF 35.00 vom 13.11.2026: ohne QR-Referenz». Wenn die Abrechnung erkannt ist, ein Link dazu.
- **P-2:** Gleicher Ablauf. Den Satz eindeutig machen, z. B. «Dwello übernimmt eine Gutschrift nur, wenn sie nicht höher ist als der offene Betrag.»
- **P-3:** Gleicher Ablauf, Vorschlag Marco Bernasconi. Den Grund nennen, z. B. «Eine Zahlung vor dem Abrechnungsdatum gehört vielleicht nicht zu dieser Abrechnung (z. B. Miete).» Dazu jeden Vorschlag einzeln abwählbar machen (Kontrollkästchen, «ausgewählte übernehmen»).
- **P-4:** Gleicher Ablauf, Erklärtext. Den Namen der Schaltfläche nennen und sagen, was bei einer Überzahlung einzutragen ist, z. B. «… öffnen Sie die Abrechnung und wählen Sie ‹Als bezahlt markieren›; tragen Sie höchstens den offenen Betrag ein und klären Sie den Rest mit dem Mieter.»
- **P-5:** Einstellungen › Absender und Konto, Hilfe bei IBAN. «schlägt Dwello … vor, wenn Sie unter Nebenkostenabrechnungen ‹Bankauszug hochladen› wählen; Sie bestätigen» schreiben. Kurz erklären, woran man eine QR-IBAN erkennt (die Bank nennt sie so), oder am Feld anzeigen, ob die erfasste IBAN eine QR-IBAN ist.

## Nicht geprüft

- Was «Zahlungen übernehmen» speichert (Datum, Betrag, Status danach, Verlauf der Abrechnung) und ob ein zweites Lesen derselben Datei die Zahlung als «schon festgehalten» erkennt: laut Aufgabe nicht gedrückt.
- Speichern unter Einstellungen: laut Aufgabe nur angesehen.
- camt.053 und ZIP-Dateien: Mir lag nur die eine XML-Datei vor.
- Andere Bildschirmgrössen und Sprachen: nicht meine Aufgabe.

Screenshots und Skripte: `/tmp/claude-0/s/153335224647/scratchpad/weber-1516camt/` (`04-upload-before.png`, `06-after-read.png`, `07-no-file.png`, `08-pierre-paid-dialog.png`, `10-absender.png`).
