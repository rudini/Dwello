# Slice-Review #1518 Mietzinsdepot, Runde 2 (`1b9aca3..e7ed482`)

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-4 | Minor | src/lib/server/deposit.ts:22-44 | Offen aus Runde 1: Die BFF-Zuordnung hat keinen Unit-Test. Nicht getestet sind leere Felder als `null`, der Rückfall auf `contracts_save_failed` und `depositRemoveError`. |

Geschlossen: C-1, C-2, C-3

- **C-1:** Drei neue Szenarien in `contract-detail.feature:709-727` prüfen jetzt die Prüfungen des Dialogs. Sie decken den fehlenden Betrag, «Freigegeben» ohne Tag und einen Tag ab, den es nicht gibt. Jedes prüft den Text am Feld und den Fokus. Ohne `check()` schliesst der Dialog oder zeigt nur `contracts_save_failed`, also schlägt jedes Szenario bei seinem eigenen Schritt fehl.
- **C-2:** Neue Szenarien gibt es für drei Stellen. Den Datenexport prüft `datenexport.feature:107` mit den Spalten «Mietzinsdepot» und «Stand des Mietzinsdepots». Den Mieterexport prüft `tenants.feature:97`. Das Anonymisieren prüft `tenant-detail.feature:85`: zuerst der Betrag als positiver Anker, danach dürfen Bank und Nummer nicht mehr erscheinen.
- **C-3:** `api-contracts.pg.test.ts:661-669` erfasst vor dem Vergleich ein Mietzinsdepot mit allen Feldern und entfernt es danach wieder. `drift` vergleicht damit jeden Schlüssel von `deposit` in `contract.json:29` mit der echten API.

## Nicht bestätigt

- Diese Prüfungen hat nur der Aufrufer gemeldet: lint, svelte check, fitness, E2E chromium «Mietzinsdepot|anonymisieren|Export» (27), die axe- und Sprachzeilen `deposit-*` (6), Backend api-contracts.pg und contract-deposit.pg (136), Prettier.
- Die Rot-Läufe sind ebenfalls nur vom Aufrufer gemeldet. Nach dem Lesen würde jedes neue Szenario ohne die Änderung bei seinem eigenen Schritt fehlschlagen:
  - Marco P-1: die Zeile `contract-deposit-paid-on` fehlt.
  - Marco P-2: `statusOn` übernimmt den gespeicherten Tag.
  - Weber P-1: Der Dialog schliesst, obwohl `aria-invalid` gesetzt ist.
  - Exporte und Anonymisieren: siehe C-2.
- Laut Commit-Nachricht hält der Test zu C-3 bestehendes Verhalten fest und brauchte deshalb keinen Rot-Lauf. Das stimmt: Die Antwort mit `deposit` gab es schon in `1b9aca3`.
- Die Hintergründe der Features habe ich nicht vollständig gelesen. Dass «Hans Müller» in `tenants.feature` ohne «der Mieter … existiert» angelegt wird und `Mieter` in `mietverträge.csv` dem Namen aus `names` entspricht, ist durch den gemeldeten grünen Lauf belegt, nicht durch meine Lektüre.

Geprüft: `check()` mit `flushSync` vor der Abfrage von `aria-invalid`, sodass ein schon behobener Fehler den Dialog nicht festhält. `[role="dialog"]` findet nur den offenen Dialog, weil `Dialog.svelte` mit `{#if open}` rendert. Der Dialog schliesst erst nach `update()`, also wartet der Given-Schritt „festgehalten“ bis zum gespeicherten Stand. Die Tage je Stand (`days`, `$derived statusOn`, `bind:value={days[status]}`) samt Wechsel zurück. Die neue Zeile «Einbezahlt am» nutzt einen vorhandenen Text, und `screens.ts` `deposit-recorded` setzt dafür `paidOn`. `EnterDate` tippt «31.02.2022» wörtlich, ohne Umrechnung. Die Screenplay-Schichten: Questions liefern Texte und Werte, `[null, null]` folgt nach einem positiven Anker. Die Features beschreiben Fachliches, und der Diff enthält nichts, das nicht zum Auftrag gehört. Ponytail: nichts zu kürzen.
