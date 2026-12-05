# Fachreview 1516-4: Bankauszug hochladen, Re-Review (Feature-Review, Runde 3)

Gegenstand: `git diff 9f518aa 36df97e -- backend/src src` im Worktree `review-1516camt-fach4`; Vorbericht `docs/reviews/1516camt-fachreview-3.md`.

Geschlossen: V-15, V-16, V-14

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| V-12 | Verwalter | Minor | Unverändert offen wie im Vorbericht (Sammelbuchung mit `NbOfTxs` grösser als die Zahl der TxDtls) |
| V-17 | Verwalter | Minor | Unverändert offen wie im Vorbericht (`chosen`, `payment-match.ts:39,60`, gilt auch innerhalb einer Datei, entgegen R3) |

## Nicht bestätigt

- Ob die Reihenfolge der Kindelemente von `TxDtls`, auf der `OWN_END` (`camt.ts:39`) beruht (Refs, Amt, CdtDbtInd, AmtDtls, Avlbty, BkTxCd, Chrgs, Intrst, RltdPties, RltdAgts, LclInstrm, Purp, RltdRmtInf, RmtInf, RltdDts, RltdPric, RltdQties, FinInstrmId, Tax, RtrInf, CorpActn, SfkpgAcct, CshDpst, CardTx, AddtlTxInf, SplmtryData), genau dem Schema camt.053/054.001.08 entspricht. Ich habe sie aus dem Gedächtnis des ISO-20022-Schemas geprüft, nicht am XSD oder an den SIX Implementation Guidelines (**unsicher**). Weil `Refs` weder `Amt` noch `CdtDbtInd` enthält, schneidet der Schnitt nach meiner Kenntnis nichts Eigenes ab.
- `bun test src/__tests__/camt.test.ts` läuft im Review-Worktree nicht (Preload `scripts/test-db.ts` findet das Paket `pg` nicht, keine `node_modules`). Die neuen Fälle habe ich deshalb mit einem eigenen Skript im Scratchpad gegen `camt.ts` nachgerechnet (siehe Geprüft).
- Weiterhin offen aus den Vorberichten: Gebühren unter `TxDtls/Chrgs` oder `Ntry/Chrgs` bei Schweizer Banken, `BookgDt/DtTm` in UTC, Sammelgutschrift in camt.053, gleiche AcctSvcrRef zwischen camt.053 und camt.054.

Geprüft: V-15 und V-16 mit einem Skript nachgerechnet (Ntry CRDT 100.00: eigenes CRDT mit Gebühr DBIT 1.50 ergibt Gutschrift 100.00; ohne eigenes `Amt`/`CdtDbtInd`, mit `AmtDtls/TxAmt` 100.00 und `Avlbty` DBIT 9.00 ergibt Gutschrift 100.00; Sammelbuchung mit zweiter TxDtls, die nur `RmtInf/…/DscntApldAmt` 5.00 hat, ergibt 100.00 und 0.00, also «nicht zugeordnet»; eigenes DBIT in einem Ntry CRDT ergibt Belastung, nicht gezählt; Betrag 0.00 bleibt 0.00); V-14: beim Bestätigen ergeben ein Body ohne Code und `BANK_STATEMENT_IMPORT_FAILED` `statements_import_confirm_failed`, andere Codes ihren eigenen Text, beim Prüfen bleibt `backend_bank_statement_import_failed`; Typografie (U+00A0 nach `i18n.test.ts`) nicht mehr beanstandet.
