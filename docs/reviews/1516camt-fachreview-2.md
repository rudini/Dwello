# Fachreview 1516-2: Bankauszug hochladen, Umsetzung (Feature-Review, Runde 1)

Gegenstand: `git diff origin/main e4eb08d` im Worktree `review-1516camt-fach2`; Vorbericht `docs/reviews/1516camt-fachreview-1.md` (R1–R7, V-1..V-8, Texte, Glossar, Datenschutz). Entscheide: #1516 «Decided (product owner)».

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| V-9 | Verwalter | Major | Betrag einer Zahlung im Sammelbuchungs-Fall falsch gelesen: `amountIn` nimmt das erste `<Amt Ccy>` irgendwo in der TxDtls (auch `InstdAmt` oder `Chrgs/Rcrd/Amt`), und bei mehreren TxDtls ohne eigenen Betrag erhält jede den Betrag der ganzen Sammelbuchung |
| V-10 | Verwalter | Minor | Abweichung (2): gleiche Zahlung (Datum + Betrag) schon festgehalten *mit* `bankRef` zählt als «nicht zugeordnet», dessen Hilfetext dann «schon von Hand festgehalten» behauptet; `payment-match.ts:88-90,109-110`. Fix: hat die gefundene Zahlung eine `bankRef`, unter `imported` («Bereits übernommen»: sie stammt ja «aus einem früheren Bankauszug»), nur ohne `bankRef` «nicht zugeordnet» |
| V-11 | Verwalter | Minor | Überlappende Dateien in einer ZIP (camt.053 + camt.054 desselben Tages, Referenzen verschieden): `once` (`payment-match.ts:105`) entdoppelt nur nach Bankreferenz, die Regel «gleiches Datum und Betrag» (V-2) gilt nur gegen schon gespeicherte Zahlungen; eine Teilzahlung würde zweimal vorgeschlagen. Fix: Datum + Betrag + Abrechnung zusätzlich gegen die schon gewählten Vorschläge aus einer *anderen* Datei des Uploads prüfen (innerhalb einer Datei bleibt R3) |
| V-12 | Verwalter | Minor | Sammelgutschrift unvollständig erkannt: `batch` nur bei höchstens einer TxDtls (`camt.ts:50,54`); ein Ntry mit `NbOfTxs` grösser als die Zahl seiner TxDtls (≥ 2) lässt die fehlenden Zahlungen ungezählt und ohne camt.054-Hinweis (Vorbericht V-3: «mit `NbOfTxs` grösser als die Zahl der TxDtls»). Fix: `batch` = `NbOfTxs > payments.length`, dann eine zusätzliche nicht zugeordnete Gutschrift für den Rest |
| V-13 | Verwalter | Minor | R1 «`CdtDbtInd` … je TxDtls, sonst des Ntry»: gelesen wird nur das des Ntry (`camt.ts:52`); eine TxDtls mit DBIT in einer CRDT-Buchung (Rückbuchung in der Sammelbuchung) würde als Gutschrift vorgeschlagen. Fix: `at(payment,'CdtDbtInd') \|\| at(head,'CdtDbtInd')` |
| V-14 | Verwalter | Minor | Abweichung (1): schlägt das Übernehmen nach einigen festgehaltenen Zahlungen fehl, sagt die Seite `backend_bank_statement_import_failed` «Dwello konnte den Bankauszug gerade nicht lesen» (`+page.server.ts:39`, `+page.svelte` `failed`), obwohl schon Zahlungen festgehalten sind. Fix: beim Bestätigen eigener Fallback-Text, Wortlaut unten |

### V-9 Betrag der Zahlung

Beleg: `backend/src/services/camt.ts:26` `const amountIn = (xml) => /<(?:[\w-]+:)?Amt\s+Ccy="(\w+)"\s*>([\d.]+)</.exec(xml)` findet das erste `Amt` mit Währung in der ganzen TxDtls, egal unter welchem Element; `camt.ts:37` `amountIn(payment) ?? entryAmount` und `camt.ts:57` wenden den Fallback auf jede TxDtls einer Sammelbuchung an. Folgen: (a) zwei TxDtls ohne Betrag in einem Ntry über CHF 300.00 ergeben zwei Gutschriften über je CHF 300.00; liegt der offene Betrag darüber, schlägt Dwello CHF 300.00 als Teilzahlung vor, obwohl der Mieter weniger zahlte, und die Mahnung verlangt danach zu wenig. (b) Fehlt `TxDtls/Amt` (camt Version 04 kennt es nicht) und steht in `AmtDtls` zuerst `InstdAmt`, gilt der vom Zahlenden angewiesene statt des gutgeschriebenen Betrags; fehlt `AmtDtls`, gilt eine Gebühr aus `Chrgs/Rcrd/Amt`. Vorbericht V-3 legte fest: «Betrag `TxDtls/Amt`, sonst `AmtDtls/TxAmt/Amt`, bei genau einer TxDtls ohne Betrag `Ntry/Amt`». Ein Betrag von CHF 0.00 würde zudem vorgeschlagen (`payment-match.ts:94` prüft nur `<= rest`) und liesse das Übernehmen an `STATEMENT_PAID_AMOUNT_ZERO` abbrechen.
Fix: Betrag nur aus dem direkten `Amt` der TxDtls (vor `AmtDtls`), sonst aus `AmtDtls/TxAmt/Amt`, sonst aus `Ntry/Amt` nur bei genau einer TxDtls; bei mehreren TxDtls ohne lesbaren Betrag zählt jede als nicht zugeordnet (oder das Ntry als Sammelgutschrift, V-3). In `certain` zusätzlich `Number(booking.amount) > 0`. Test: unit (camt.test.ts: zwei TxDtls ohne Betrag; TxDtls mit `InstdAmt` ≠ `TxAmt`; TxDtls nur mit `Chrgs`).

Nachgerechnet (`matchBookings`): Saldo 442.90, bezahlt 10.00, Rest 432.90. Gutschrift 100.00 → Teilzahlung, Rest 332.90; Gutschrift 432.90 → Zahlung, Rest 0.00; 500.00 → nicht zugeordnet (V-1). Zwei Gutschriften 300.00 (Tag 2) und 100.00 (Tag 1): nach Datum 100.00 (Rest 332.90), dann 300.00 (Rest 32.90), R3 hält. Rückerstattung (Saldo −20.00): nicht zugeordnet (R2). Szenario: 442.90 − 100.00 = 342.90 stimmt mit `statement-payment-import.feature` (Panel «Bezahlt: CHF 100.00, offen: CHF 342.90»).

## Wortlaut

| key | de | fr | it | en |
|---|---|---|---|---|
| statements_import_confirm_failed | Dwello konnte nicht alle Zahlungen übernehmen. Lesen Sie den Bankauszug erneut: Schon übernommene Zahlungen stehen dann unter «Bereits übernommen». | Dwello n’a pas pu reprendre tous les paiements. Lisez à nouveau le relevé bancaire : les paiements déjà repris figurent alors sous « Déjà repris ». | Dwello non è riuscito a riprendere tutti i pagamenti. Legga di nuovo l’estratto bancario: i pagamenti già ripresi figurano allora sotto «Già ripresi». | Dwello could not take over all payments. Read the bank statement again: payments already taken over are then listed under «Already taken over». |

## Zu den Abweichungen des Aufrufers

- (1) Keine Transaktion: annehmbar. Das Bestätigen liest die Datei neu und prüft gegen den aktuellen Stand (`payment-import.service.ts:165`), jede Zahlung läuft durch `updateStatementStatus`/`recordPayment` (Betrag ≤ Rest, `checkPaidDate`), die Bankreferenz verhindert die zweite Übernahme, der Knopf ist während `busy` gesperrt (`Button.svelte:40,76`). Offen nur der Text (V-14).
- (2) Siehe V-10: Mein Fix im Vorbericht meinte mit «Bankreferenz einer früheren Übernahme» die `bankRef` der schon gespeicherten Zahlung; genau dann trifft «aus einem früheren Bankauszug» zu.
- (3) Eine TxDtls ohne eigene AcctSvcrRef nimmt die des Ntry ohne Positionszusatz: bestätigt, die Position braucht es nur zur Unterscheidung mehrerer TxDtls (R6).
- (4) `backend_bank_statement_import_failed`, `statements_import_file_missing`, `_file_choose`, `_file_none`: in allen vier Sprachen sinngleich, Begriffe nach Glossar; für das Lesen passend (für das Bestätigen V-14).
- (5) Toast «1 Zahlung übernommen. Eine Abrechnung mit einer Teilzahlung bleibt mit dem Rest offen.»: bestätigt.
- (6) Datenschutz: Datei nur im Speicher (`+page.server.ts:11-20,34`, Backend `importPayments` ohne Schreiben); `codedBody` protokolliert nur unerwartete Fehler (`coded-error.ts:33`), deren Objekt den Dateiinhalt nicht trägt; `payments[]` erhält nur `date`, `amount`, `recordedAt`, `bankRef` (`statement.service.ts:164`), keine Namen oder IBAN der Zahlenden. Die Bedingungen des Vorberichts halten; keine Änderung der Datenschutzerklärung nötig.

## Nicht bestätigt

- Ob Schweizer Banken in camt.054 Version 04 die TxDtls immer mit `AmtDtls/TxAmt` liefern und ob `InstdAmt` bei QR-Zahlungen in CHF je vom `TxAmt` abweicht (bestimmt die Häufigkeit von V-9 b): SIX Implementation Guidelines nicht im Wortlaut gelesen; nur die Fixtures `backend/src/__tests__/fixtures/camt/*.xml` (handgeschrieben) gesehen.
- `BookgDt/DtTm` in UTC («Z»): `camt.ts:53` nimmt die ersten zehn Zeichen, nicht den Tag in Schweizer Zeit (Vorbericht V-4); ob eine Bank UTC liefert, nicht geprüft (Fixture UBS ohne Zeitzone).
- Weiterhin offen aus dem Vorbericht: Sammelgutschrift in camt.053, Gleichheit der AcctSvcrRef zwischen camt.053 und camt.054, Erfüllung mit Gutschrift (Lehre).

Geprüft: R1 (BOOK, Storno, CHF, Belastungen ungezählt), R2 (nur Versendet/Überfällig mit Saldo > 0, Referenz exakt `statementQRReference`), R3, R4, R5 (nichts vor der Bestätigung, `recordPayment` mit Buchungsdatum und `bankRef`), R6, R7 bis auf V-10/V-12, V-1, V-4 (Periodenende/Zukunft nicht zugeordnet, vor Abrechnungsdatum mit `statements_import_row_early`), V-7 (Rückkehr zur Liste mit Toast), Texte aller vier Sprachen wortgleich mit dem Vorbericht (`_other` als `_many`), Glossarzeilen und `i18n-begriffe.md` wie entschieden, `settings_iban_help`, Szenarioänderungen von e4eb08d (Verlauf «Bezahlt» von vor 5 Tagen prüft das Buchungsdatum).
