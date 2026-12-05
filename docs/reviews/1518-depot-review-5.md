# Code-Review #1518 Mietzinsdepot, Runde 5 (Abschlussrunde nach Merge von main)

Umfang: Merge-Commit 744ac36 (`git show --remerge-diff 744ac36`) und 8904cc1 (`git diff 744ac36 8904cc1`); 2b82b5d mitgelesen. Worktree `/tmp/claude-0/s/563979266289/review-1518-merge2`.

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| – | – | – | Keine Befunde |

Keine Blocker, keine Major.

Geprüft: Konfliktlösung in `messages/{de,fr,it,en}.json` (alle vier gültiges JSON, je 2771 Schlüssel, je 103 `handover_*`/`contracts_deposit_*`-Schlüssel, beide Blöcke vollständig, keine Konfliktmarker); Umbenennung der Migration 0049 → `backend/migrations/0050_contract_deposit.sql` ohne Inhaltsänderung, Runner wendet Dateien sortiert nach Namen an (`backend/src/db/migrate*.ts:19`), keine Verweise auf den alten Namen ausser in historischen Berichten; Sessiondatei `docs/archive/sessions/1518.md` nennt 0050 richtig. Verschiebung der Depot-Routen nach `backend/src/routes/contract-deposits.ts`: Schema und Handler unverändert übernommen, in `contracts.ts` keine verwaisten Importe (`errorBody`, `getContract` weiter genutzt, `removeDeposit`/`setDeposit`/`DEPOSIT_STATUSES` entfernt). Erreichbarkeit: `depositRoutes` (ohne eigenes Präfix) wird in `contractRoutes` (Präfix `/api/v1/contracts`) nach `.use(authMiddleware)` eingebunden (`contracts.ts:121-122`), die Routen liegen also weiter unter `/api/v1/contracts/:id/deposit`. Schutz: `authMiddleware` ist benannt (`name: 'auth'`, dedupliziert) und `derive` mit `as: 'scoped'`; die Hooks des Elternteils greifen für die danach eingebundenen Routen, das eigene `.use(authMiddleware)` schützt das Modul zusätzlich, falls es anderswo eingebunden würde, und folgt der Konvention der übrigen Routenmodule. Das Design ist tragfähig. Der neue 401-Test (`backend/src/__tests__/auth.pg.test.ts:32-36`) belegt beides: Eine nicht vorhandene Route antwortet 404 (der `derive`-Hook läuft ohne Treffer nicht), 401 zeigt also, dass die Route erreichbar und geschützt ist. Er hält Verhalten fest, das die Basis schon zeigt, das sagt die Commit-Nachricht von 8904cc1; ein Rot-Lauf ist dafür nicht nötig (CLAUDE.md, Workflow 2). Dass der Test nicht rot wird, wenn nur das eigene `.use` fehlt, ist richtig benannt und kein Mangel, weil der Schutz durch den Elternteil das zugesicherte Verhalten ist. 2b82b5d: Betrag über 0 per Schema-Muster, nicht existierende Tage werden vor der `DEPOSIT_DATE_BEFORE_PAID_IN`-Prüfung abgelehnt, beides mit pg-Tests.

## Nicht bestätigt

- Vom Aufrufer gemeldet, von mir nicht ausgeführt: backend type-check, svelte check, lint, `fitness --base origin/main --structure` (0 Fehler, Health Score 86,9), `bun test` auth.pg / contract-deposit.pg / api-contracts.pg, Prettier auf neuen Dateien.
- Vom Aufrufer als laufend gemeldet, Ergebnis unbekannt: `vitest --changed`, Backend-pg-Tests contract*/tenant-*/data-export, E2E `contract-detail.feature`.
- Den fallow-Health-Score (86,7 → 86,9) und die Fan-in-Begründung habe ich nicht nachgerechnet; nur die Commit-Nachricht und das Ergebnis des Aufrufers gelesen.
