# Code-Review 1524-storage, Runde 1 (e963bdf..a9130e6)

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| C-1 | Minor | UBIQUITOUS_LANGUAGE.md:62 | Die Zeile «Referenzindex … `reference_index` Feld» nennt nach der Umbenennung in Migration 0048 eine Spalte, die es nicht mehr gibt, und den alten Begriff statt «Referenzzinssatz». Das Glossar darf nur für die Zeilen geändert werden, die #1514/#1524 unter «Decided (product owner)» nennen. Also nachführen, sobald die Fachprüfung den Begriff bestätigt hat (spätestens im Slice mit den Texten), und das im Pull Request erwähnen. |
| C-2 | Minor | backend/src/routes/contracts.ts:58-62, 78 | Die neuen Felder im Body von `POST /contracts` sind ungetestet. `rent-basis.pg.test.ts` prüft nur `PUT`. Fällt `...rentBasis` aus `contractBodySchema` weg, entfernt Elysia die Felder still und kein Test schlägt fehl. Vorschlag: In `rent-basis.pg.test.ts` einen Fall ergänzen, der einen Mietvertrag mit den vier Feldern anlegt und sie per GET zurückliest. |

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: `bun run lint`, `bun run check`, `bun run fitness -- --base origin/main --structure`, `cd backend && bun run type-check`, `bunx vitest run --changed origin/main` (115 passed), `bun test rent-basis.pg.test.ts tenant-export.pg.test.ts api-contracts.pg.test.ts` (147 pass), dazu der gemeldete Rot-Lauf des neuen Export-Tests und des Drift-Tests für `contract.json`.
- Ob `rent-basis.pg.test.ts` ohne die Änderung rot ist, habe ich nur durch Lesen beurteilt. Ohne die Felder liefert GET `undefined`, `toEqual` erwartet `null`, also wäre der Test rot.
- Prettier auf der geänderten Zeile `src/lib/types.ts:125` (`Partial<RentBasis> & Pick<`) und der langen `finally`-Zeile in `tenant-export.pg.test.ts:371`: nicht ausgeführt. Beides sind Dateien, die schon vorher existierten, CI prüft dort kein Prettier.

Geprüft: Migration 0048 (Umbenennung statt Änderung einer bereits angewendeten Migration, Typen passend zu Drizzle), Drizzle-Spalten und Select-Felder, Body-Schemas für POST und PUT, die Übernahme bei create/update (`insert(...).values(feeRate(data))` bzw. `set`), Mieterexport sowie `daten.json` des Datenexports (dort über `select()`, enthält die Felder automatisch). Ausserdem `contract.json`, `src/lib/types.ts`, beide Dokus und dass kein `referenceIndex` mehr in `src`, `backend/src` und `tests` steht. Ponytail: kein ungenutzter Code und keine Kopie eines vorhandenen Helpers.
