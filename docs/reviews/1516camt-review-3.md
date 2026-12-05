# Code-Review 1516camt, Runde 3 (Abschlussrunde vor dem Push)

Bereich: `git diff 9f518aa 87e5b14^1` ohne Berichte, Plan und Archiv (1ce9a65, 36df97e); Merge 87e5b14 bringt nur `.github/workflows/fallback-review.yml` aus `main`.

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| C-8 | Minor | src/routes/statements/payment-import/+page.server.ts:41 | Der Zweig `!body?.code` (Antwort ohne Code bei der Übernahme) hat keinen Test mehr: der bisherige Test mit `{ error: 'boom' }` wurde auf den Code `BANK_STATEMENT_IMPORT_FAILED` umgestellt. Nimmt man `!body?.code \|\|` heraus, zeigt die Seite bei einer Antwort ohne Code (z. B. Proxy-Fehler) `backend_bank_statement_import_failed` statt `statements_import_confirm_failed`, und kein Test schlägt fehl. Ein zweiter Fall (`it.each` mit beiden Antworten) schliesst das. |

Keine Blocker/Major.

Geprüft: `OWN_END` folgt der Elementfolge von `TxDtls` in camt.054.001.04 und .08 (Refs, Amt, CdtDbtInd, danach AmtDtls … SplmtryData; vor Amt liegt nur Refs ohne Amt/CdtDbtInd), `[\s>]` trennt `<Tax>` von `<TaxAmt>`, Namensraum-Präfixe abgedeckt; ohne eigenes Amt (v04) greift weiter `AmtDtls/TxAmt`. Beide neuen camt-Tests wären auf der Basis rot (Basis nahm das erste `CdtDbtInd` aus `Chrgs` bzw. teilte nur an AmtDtls/Chrgs, fand also 5.00), der umgestellte Frontend-Test ebenso (Basis gab bei Code `backend_bank_statement_import_failed`). Der Code `BANK_STATEMENT_IMPORT_FAILED` ist der Rückfall in `backend/src/routes/payment-import.ts:15`; andere codierte Ablehnungen bei der Übernahme laufen unverändert über `backendMessage`. Texte in allen vier `messages/*.json` vorhanden, keine neuen Texte, keine fremden Änderungen im Delta.

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: `bun run lint`, `bun run check`, Backend `type-check`, `fitness --structure` (0 Fehler), Backend-Tests camt / payment-match / payment-import.pg / api-contracts, `bunx vitest run src/__tests__/payment-import.test.ts`, die Rot-Läufe der drei Tests.
- Der 500-Antwortkörper im Frontend-Test steht inline statt in `tests/contracts`; ein 500 der Route lässt sich im Vertragstest kaum erzeugen, die Form entspricht `codedBody` (`backend/src/services/coded-error.ts`, nicht weiter geprüft).
- Ob echte Bankdateien (PostFinance, UBS, Raiffeisen) Elemente ausserhalb der ISO-Reihenfolge vor `Amt` setzen: keine Beispieldateien im Worktree über die Tests hinaus geprüft.
