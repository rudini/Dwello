# Review #1489, Runde 1 (b593023..1063f48)

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-1 | Minor | tests/e2e/features/contract-new.feature:348, :357, :365; tests/e2e/fixtures/dates.ts:14 | Der relative Name steht wörtlich im erwarteten Ablehnungstext und ergibt für den Product Owner falsches Deutsch («vor dem Monatserster in 2 Monaten», «nach dem Monatsletzter in 4 Monaten», «ab Monatserster in 5 Monaten»; Dativ wäre «Monatsersten/Monatsletzten»). Ausserdem liegt «Monatserster in 2 Monaten» an jedem Tag ausser dem 1. weniger als zwei Monate entfernt (am 15.12. ist es der 01.02.). Die Issue nennt als Beispiel «ab dem 1. des übernächsten Monats», und das wäre genau. Die Prüfung selbst rechnet richtig. |

Keine Blocker, keine Major.

Geprüft: Monatsrechnung in `dayNamed` (Date.UTC mit Monatsüberlauf, Tag 0 = Monatsletzter, Jahreswechsel; nachgerechnet für Okt./Nov./Dez. 2026 und Jan. 2027, z. B. heute 2026-12-01 → 2027-02-01 / 2027-04-30 / 2027-05-01). Der Vertragsbeginn liegt immer mindestens 32 Tage in der Zukunft, nie in der Vergangenheit. Die Überschneidungen bleiben gleich (Bruno endet 2 Monate nach Annas Beginn bzw. beginnt 3 Monate danach, wie vorher). `longDay` folgt `formatDateLong` (src/lib/utils/format.ts:39) für de mit UTC. Das ist ein von der Issue gewollt berechneter Text, und die Prüfung «Vertragsbeginn» prüft weiterhin das ganze lange Datum. Die geteilten Steps verhalten sich bei ISO-Daten und gewöhnlichen Texten wie vorher (`day`/`withDays` lassen Strings ohne relativen Namen unverändert; `day(value) === value` führt zum alten Zweig mit `names`). Die Steps rufen nur Tasks, Questions und Fixtures auf (Screenplay eingehalten). Die Spec-Änderung ist mit «Spec change approved: #1489» in der Commit-Nachricht gedeckt. Die restlichen festen Daten in beiden Dateien liegen in der Vergangenheit oder bei 2099 und werden nicht rot. Die Ponytail-Prüfung ergab nichts Ungenutztes.

## Nicht bestätigt

- Rotlauf (27 Szenarien rot mit Beginn 2026-11-01) und Grünlauf (70 passed auf chromium und api): «vom Aufrufer gemeldet». Ich habe sie nicht selbst ausgeführt.
- bun run lint, bun run check, eslint/prettier auf den geänderten .ts-Dateien und Commit-Hooks: «vom Aufrufer gemeldet».
- Ob Firefox/WebKit den langen Wochentag gleich schreiben wie Node-ICU, habe ich nicht geprüft. Vorher galt dasselbe für den festen Text, deshalb ist das kein neues Risiko.
