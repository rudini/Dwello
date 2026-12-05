# Review 3 (Abschlussrunde 1) – #1518 Mietzinsdepot, Delta 304cfc8..f7f795a

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| – | – | – | Keine Befunde |

Geprüft: `COLUMNS`/`WORDS` in `backend/src/services/data-export.service.ts` sind Schlüssel für Schlüssel gleich wie im gelöschten `export-labels.ts` (sortierter Vergleich); es fehlen nur die sechs `deposit*`-Spalten und `held`/`release_requested`/`released`, die wortgleich in `deposit.service.ts:58-72` stehen; keine Schlüssel-Kollision durch die Spreads. Die Spaltenliste der Tabelle `contracts` (`data-export.service.ts:437`) ist explizit, deshalb ergibt `depositCells(null) = {}` dieselben leeren Zellen wie vorher `deposit?.amount` usw. `depositsIn(tx)` liest weiter in der Transaktion und liefert dieselbe Map ohne `contractId`. `FILES`/`Table` sind unverändert verschoben (`export-files.ts`). `depositErrors` ist gleichwertig zur alten Prüfung (da `FRANCS` nur Ziffern zulässt, kann `Number(typed)` nicht NaN sein); `depositStatusText` gleichwertig zu `shownStatus` (`formatDate('')` bei «Hinterlegt» wird berechnet, aber nicht gezeigt, und wirft nicht). Keine verwaisten Imports oder Verweise auf `export-labels`/`deposit-limit`. Die neuen Tests in `src/__tests__/deposit.test.ts` halten bestehendes Verhalten fest (Commit nennt die Rot-Läufe durch Brechen der Funktionen); kein Text, kein Screen, kein Szenario und keine Gate-Datei geändert. ponytail-review: nichts zu kürzen ausser dem, was die Fitness-Prüfung verlangt.

## Nicht bestätigt

- Lint, svelte-check, Backend-Type-Check, `fitness --base origin/main --structure` (0 Fehler), fallow-MI (data-export.service.ts 84.7), vitest `deposit.test.ts` (8, rot gesehen), Backend `data-export.pg`, `contract-deposit.pg`, `tenant-export.pg` (48), E2E chromium `-g "Mietzinsdepot|anonymisieren|Export|contract-detail deposit-"` (33), Prettier auf neuen Dateien: vom Aufrufer gemeldet; ich habe keine Tests ausgeführt.
