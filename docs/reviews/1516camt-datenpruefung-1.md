# Datenprüfung #1516 «Bankauszug hochladen» (Runde 1)

Geprüfter Stand: Worktree `/tmp/claude-0/s/153335224647/scratchpad/review-1516camt-daten`, Commit b58e0f1. App: Persona-Stack (Frontend :3300, Backend :3301), Datenbank `dwello_persona`. Es wurde nichts geschrieben: nur `psql` (SELECT), `curl` GET, Dateien lesen, `pdftoppm`/`pdftotext` auf Kopien im Scratchpad. Für die GET-Aufrufe habe ich das Sitzungs-JWT des Persona-Kits (Verwalter, Secret des Persona-Stacks) selbst ausgestellt.

## Befunde

| ID | Schwere | Datensatz | Erwartet | Tatsächlich |
|----|---------|-----------|----------|-------------|
| – | – | – | – | Keine Befunde. Alle geprüften Beträge, Daten und QR-Rechnungen stimmen auf den Rappen. |

Es gibt keinen Blocker, Major oder Minor. Was ich nicht prüfen konnte, steht unter «Nicht bestätigt».

## Was ich nachgerechnet habe

### 1. Saldo der drei Abrechnungen (eigene Neuberechnung, ohne Dwello-Code)

Skript: `/tmp/claude-0/s/153335224647/scratchpad/w-daten-recompute.py`. Es liest Rechnungen, Kategorien, Verteilschlüssel, Wohnungen, Mietverträge, Akonto, Heizprofil und Tankbestand aus der Datenbank. Die Regeln stammen aus `docs/nebenkostenabrechnung-anforderungen.md` («Regeln in Dwello» 1 bis 9).

| Abrechnung | Zwischensumme | Pauschale | Ihre Nebenkosten | Akonto | vor Rundung | Saldo (5 Rappen, zugunsten Mieter) | gespeichert |
|---|---|---|---|---|---|---|---|
| Sarah Meier A2, d88687eb | 1511.82 | 45.35 (3 %) | 1557.17 | 1320.00 (6 × 220) | 237.17 | 237.15 | 237.15 |
| Hans Müller 1.01, 6eb3e1bc | 3005.65 | 90.17 (3 %) | 3095.82 | 2880.00 | 215.82 | 215.80 | 215.80 |
| Marco Bernasconi B2, 9755f4b3 | 3225.34 | 80.63 (2.5 %) | 3305.97 | 3120.00 | 185.97 | 185.95 | 185.95 |

Alle 6 + 8 + 6 Positionen (`utility_statement_line_items`: Gesamtbetrag, Wohnungsanteil, Anteil des Mieters) stimmen einzeln mit meiner Rechnung überein. Ausgabe des Skripts (Auszug):

```
== Sarah Meier A2     ... subtotal 1511.82 fee 45.35 costs 1557.17 advance 1320 raw 237.17 saldo 237.15 stored 237.15 OK
== Marco Bernasconi B2 ... subtotal 3225.34 fee 80.63 costs 3305.97 advance 3120 raw 185.97 saldo 185.95 stored 185.95 OK
== Hans Mueller 1.01   ... subtotal 3005.65 fee 90.17 costs 3095.82 advance 2880 raw 215.82 saldo 215.8  stored 215.80 OK
```

### 2. Offener Betrag, Zahlungen, Status nach der Übernahme

Abfrage: `select id,balance,status,paid_amount,paid_date,payments from utility_statements where id in (...)`.

| Abrechnung | Saldo | Zahlungen (DB) | Bankdatei | paid_amount | paid_date | Status | Offen (Saldo − Zahlungen) |
|---|---|---|---|---|---|---|---|
| Sarah Meier | 237.15 | 100.00, Datum 2026-11-18, bankRef PF-M-1 | `marco-bankauszug.zip`: Eintrag PF-M-1, CHF 100.00, Buchung 2026-11-18, Referenz 010225128180199639850443287 | 100.00 | leer (Teilzahlung) | DB `sent`, API und Seite «Überfällig» (Frist 04.12.2026 ist vorbei, heute 05.12.2026) | 237.15 − 100.00 = **137.15** |
| Hans Müller | 215.80 | 215.80, Datum 2026-11-20, bankRef PF-H-1 | `helga-gutschriften.xml`: PF-H-1, CHF 215.80, 2026-11-20, Referenz 005227785462683031361061705 | 215.80 | 2026-11-20 (Datum der letzten Zahlung) | `paid` | 0.00 |
| Marco Bernasconi (nicht übernommen) | 185.95 | `[]` | `weber-gutschriften.xml`: PF-W-2, CHF 50.00, Buchung 2026-11-01 | NULL | NULL | `sent` (API «Überfällig») | 185.95 − 50.00 = **135.95** (stimmt mit dem Vorschlag «offen bleiben CHF 135.95») |

- Beträge und Buchungsdaten der beiden übernommenen Zahlungen stimmen mit den Bankdateien überein, auf den Rappen.
- Die QR-Referenz jedes Eintrags gehört zur richtigen Abrechnung. Ich habe sie aus der Abrechnungs-ID neu berechnet (erste 20 Hexziffern der ID als Dezimalzahl, auf 26 Stellen aufgefüllt, dazu die Prüfziffer Modulo 10 rekursiv) und alle drei stimmen mit `qr_bill_reference` und der Bankdatei überein.
- Die Prüfziffer rechne ich mit der Tabelle `0 9 4 6 8 2 7 1 3 5`. Ich habe sie am SIX-Beispiel «21 00000 00003 13947 14300 09017» (Prüfziffer 7) validiert. Meine erste Tabelle aus dem Gedächtnis war falsch und lieferte 5; sie ist verworfen.
- Die übrigen Einträge der Dateien passen zur Vorschlagsregel (versendet oder überfällig, offener Betrag, höchstens der Rest):
  - `weber-gutschriften.xml`, PF-W-1: CHF 200.00 auf NK-11111111-2025-0003 (Saldo 142.35) liegt über dem Rest, wird also nicht vorgeschlagen.
  - PF-W-3 und PF-M-2 haben keine QR-Referenz und sind nicht zugeordnet.
- Vor der Übernahme gab es keine Mahnung und keine Zurücksetzung: `payment_resets = []`, keine Zeile in `documents` zu den drei Abrechnungen.

### 3. Abrechnungsseite in allen vier Sprachen (Sarah Meier, GET `/statements/d88687eb-...`, Cookie `PARAGLIDE_LOCALE`)

| Sprache | Saldo | Zahlungszeile | Verlauf |
|---|---|---|---|
| de | CHF 237.15 | Bezahlt: CHF 100.00, offen: CHF 137.15 | Teilzahlung über CHF 100.00, 18.11.2026 |
| fr | CHF 237.15 | Payé : CHF 100.00, reste dû : CHF 137.15 | Paiement partiel de CHF 100.00, 18.11.2026 |
| it | CHF 237.15 | Pagato: CHF 100.00, ancora dovuto: CHF 137.15 | Pagamento parziale di CHF 100.00, 18.11.2026 |
| en | CHF 237.15 | Paid: CHF 100.00, outstanding: CHF 137.15 | Part payment of CHF 100.00, 18.11.2026 |

Die Seite zeigt zusätzlich «Nachzahlung vor Rundung CHF 237.17», «Rundung auf 5 Rappen − CHF 0.02», «Saldo: Nachzahlung CHF 237.15». Alle Zeilen stimmen mit meiner Rechnung überein.

Hans Müller (de): «Bezahlt am 20.11.2026», Verlauf «Bezahlt 20.11.2026», Saldo 215.80 (vor Rundung 215.82, Rundung − 0.02). Marco Bernasconi (de): keine Zahlung, Saldo 185.95 (vor Rundung 185.97, Rundung − 0.02).

### 4. QR-Rechnungen (gespeicherte PDFs, Seite 3, 400 dpi gerendert)

Es gibt keinen QR-Decoder im Sandkasten, und `pip install` wurde nicht zugelassen. Ich habe deshalb einen eigenen Decoder geschrieben: `/tmp/claude-0/s/153335224647/scratchpad/w-daten-qr.py`. Er liest das Raster, die Formatinfo und die Maske, liest die Codewörter, korrigiert mit Reed-Solomon (das Schweizer Kreuz überdeckt Module; 8 bis 12 Symbolfehler wurden korrigiert, die Syndrome sind danach null) und parst die Segmente (Byte, Numerisch). Er ist nicht öffentlich geprüft, aber der Nutzinhalt ist vollständig und stimmig (`SPC`, `0200`, …, `EPD`).

| Abrechnung | IBAN | Betrag | Währung | Referenz (Typ QRR) | Prüfziffer | Mitteilung | Zahlbar durch |
|---|---|---|---|---|---|---|---|
| Sarah Meier | CH4431999123000889012 | 237.15 | CHF | 010225128180199639850443287 | 7, stimmt | Nebenkostenabrechnung NK-22222222-2025-0002 | Sarah Meier, Hirschmattstrasse 21, 6003 Luzern |
| Hans Müller | CH4431999123000889012 | 215.80 | CHF | 005227785462683031361061705 | 5, stimmt | Nebenkostenabrechnung NK-11111111-2025-0001 | Hans Müller, Bahnhofstrasse 42, 8001 Zürich |
| Marco Bernasconi (it) | CH4431999123000889012 | 185.95 | CHF | 007146629448726983292771842 | 2, stimmt | Conteggio spese accessorie NK-22222222-2025-0004 | Marco Bernasconi, Seeweg 15, 6003 Luzern |

- Zahlbar an in allen drei: Muster Immobilien AG, Bahnhofstrasse 1, 8001 Zürich, CH. Das stimmt mit `configuration` überein.
- Die IBAN besteht die Modulo-97-Prüfung. Die IID 31999 liegt im QR-IID-Bereich.
- Der gedruckte Zahlteil (pdftotext) nennt dieselben Werte wie der QR-Code. Er ist lesbar und stimmt auch in den Referenzgruppen (zum Beispiel «01 02251 28180 19963 98504 43287»).
- Wichtig: Diese PDFs sind die gespeicherten PDFs «wie versendet». Sie sind vor der Teilzahlung entstanden (Sarah: `pdf_generated_at` 2026-12-04 23:58 UTC, Zahlung erfasst 2026-12-05 00:02 UTC). Deshalb nennt Sarahs QR-Rechnung noch den vollen Saldo 237.15. Das ist der Stand «wie versendet» (siehe «Nicht bestätigt», Punkt 2).

## Nicht bestätigt

1. **Mahnung nach der Teilzahlung (Sarah Meier).** Zu den drei Abrechnungen gibt es kein Dokument (`select ... from documents where statement_id in (...)` liefert 0 Zeilen). Eine Mahnung entsteht nur über `POST /api/v1/statements/:id/reminders`, und das würde Daten der Personas verändern. Gesucht habe ich in der Tabelle `documents` und in den GET-Routen von `backend/src/routes/statements.ts` und `documents.ts`. Dort gibt es keine Vorschau. Beim Lesen des Codes (`reminder.service.ts`, `reminderOn`) rechnet der Zahlteil mit `balance − paidAmount` = 137.15; das ist keine Prüfung der Ausgabe. Offen: Brief und QR-Betrag einer echten Mahnung nach der Teilzahlung. Empfehlung: eine Persona oder der Aufrufer sendet die Mahnung für Sarah Meier und wir prüfen danach den Betrag (erwartet 137.15 im Zahlteil, «bereits bezahlt CHF 100.00», offener Betrag 137.15).
2. **PDF der Abrechnung nach der Teilzahlung (Sarah Meier).** Das gespeicherte PDF stammt von vor der Zahlung und nennt weiter 237.15 (Text und QR-Code); `PDF herunterladen` liefert genau dieses. Das Glossar sagt, das PDF «nach einer Teilzahlung» nenne den offenen Betrag. Ein solches PDF entsteht nur durch neues Erstellen (`generate-pdf`, schreibend), und das habe ich nicht ausgelöst. Der Stand «wie versendet» bleibt nach einer Zahlung unverändert, wenn man sie von Hand mit «Zahlungseingang festhalten» erfasst; die Übernahme aus dem Bankauszug verhält sich gleich (`recordPayment` setzt `pdfBlob` nicht zurück). Das ist kein Befund dieser Änderung. Offen: der Inhalt eines nach der Teilzahlung neu erstellten PDFs (erwartet: «Bereits bezahlt CHF 100.00», Zahlteil und QR-Code über 137.15).
3. **Prüfseite «Bankauszug hochladen» selbst.** Die Seite zeigt die Vorschläge nur nach einem Upload (POST). Der Auftrag erlaubte nur GET und Lesen, deshalb habe ich die Seite nicht aufgerufen. Die Anzeige «offen bleiben CHF …» und der Hinweis «früher als das Abrechnungsdatum» (Marcos Buchung 01.11.2026 liegt vor dem Abrechnungsdatum 04.11.2026) sind nur aus den Datenbankwerten abgeleitet: Sarah 137.15 und Marco 135.95 stimmen mit meiner Rechnung und mit den Werten, die der Aufrufer von der Seite gemeldet hat, überein. Offen: der Wortlaut der Seite in fr/it/en und die Liste «bereits übernommen» nach einem zweiten Upload (erwartet für PF-M-1 und PF-H-1).
4. **Marco Bernasconi: Übernahme.** Nicht übernommen und nicht verändert (nur angesehen). Die Zahlung nach der Übernahme habe ich nicht gesehen. Erwartet nach der Übernahme: `payments = [{date 2026-11-01, amount 50.00, bankRef PF-W-2}]`, `paid_amount 50.00`, `paid_date` leer, offen 135.95.

## Geprüft

Geprüft: Abrechnungen d88687eb (Sarah Meier, Saldo, Teilzahlung, offener Betrag, Seite in de/fr/it/en, QR-Rechnung im gespeicherten PDF), 6eb3e1bc (Hans Müller, Saldo, Vollzahlung, Status, Bezahldatum, Seite, QR-Rechnung im gespeicherten PDF), 9755f4b3 (Marco Bernasconi, Saldo, Vorschlag und offener Betrag, Seite, QR-Rechnung im gespeicherten PDF), alle Positionen der drei Abrechnungen, Zuordnung der QR-Referenzen und Prüfziffern der Einträge in den Bankdateien (`marco-bankauszug.zip`, `helga-gutschriften.xml`, `weber-gutschriften.xml`, `anna-gutschriften.xml`, `sven-gutschriften.xml`).

## Dateien

- Neuberechnung: `/tmp/claude-0/s/153335224647/scratchpad/w-daten-recompute.py`
- QR-Decoder: `/tmp/claude-0/s/153335224647/scratchpad/w-daten-qr.py` (Aufruf: `python3 w-daten-qr.py <gerenderte Seite 3 als PNG>`)
- Gerenderte Seiten und Seitentexte: `/tmp/claude-0/s/153335224647/scratchpad/w-daten-out/` (`<id>.p-3.png`, `<id>.stored.txt`, `s-de.html`, `s-fr.html`, `s-it.html`, `s-en.html`)
- Reproduktion der Datenbankwerte: `PGPASSWORD=dwello psql -h localhost -U dwello dwello_persona -c "select id,balance,status,paid_amount,paid_date,payments from utility_statements where id in ('d88687eb-5410-4741-a368-62e4e03223dd','6eb3e1bc-4f93-48a3-a6ba-5640005e44fe','9755f4b3-fb28-4cb9-a300-dfa78d10d600')"`
