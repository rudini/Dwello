# Review #1486, Runde 1 (c6b6fd1 gegen origin/main)

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| – | – | – | Keine Befunde |

Geprüft: alle 4 Dateien des Diffs. Der Backend-Test nimmt die neue Frist aus `daysAfter(swissToday(), 60)` (`backend/src/__tests__/statement.routes.pg.test.ts:257`, Helfer aus `backend/src/services/today.ts`, kein eigener Datumscode) und liegt damit immer 30 Tage hinter der Standardfrist. Das Szenario (`tests/e2e/features/statement-detail.feature:1862`) verlängert die angezeigte Frist «um 30 Tage», ohne Fake-Clock, und sagt nur, was der Verwalter will. Der Task `extendPaymentDeadlineBy` (`tests/e2e/tasks/statement-edit.ts:16-21`) liest den Feldwert im Format TT.MM.JJJJ (das Format zeigen die DOM-Tests in `statement-pages.dom.test.ts:3132`), rechnet in UTC ohne Sommerzeitfehler und nutzt dann den bestehenden Task `extendPaymentDeadline` wieder. Eine Frage in einem Task ist erlaubt (`tests/e2e/CLAUDE.md`, «A task may ask a question»). `Navigate.to` wartet auf die Hydration, der Wert ist also schon gesetzt. Der Step ruft nur einen Task auf (Screenplay-Schichten eingehalten). Die alte Step-Definition «… auf {string} verlängert mit der Bemerkung {string}» bleibt unverändert, weil `statement-edit.feature:17` sie noch nutzt. Die Spec-Änderung ist im Commit mit `Spec change approved: #1486` belegt. Keine UI-Texte, keine neuen Screens, nichts ausserhalb der Anforderung. Ponytail: kürzester Diff, kein ungenutzter Code.

## Nicht bestätigt

- Rotlauf beider Tests auf der Basis (Backend: `refundBy.pdfChange` null statt `'refund_by'`; E2E: kein Rat angezeigt): vom Aufrufer gemeldet. Beim Lesen plausibel: Am 2026-12-01 ist 2026-12-31 gleich der Standardfrist (heute + 30), es gibt also keine Änderung.
- Backend `statement.routes.pg.test.ts` 16/16, E2E statement-detail.feature + statement-edit.feature (chromium und api, 182 passed, danach 2 passed nach dem `?? ''`-Fix), `bun run lint`, `bun run check`, fitness, backend type-check, `vitest --changed`: vom Aufrufer gemeldet, nicht selbst ausgeführt.
