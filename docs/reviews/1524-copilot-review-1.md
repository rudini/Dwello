# Code-Review 1524-copilot, Runde 1 (Delta 372987e..43e334a)

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| C-1 | Major | src/lib/contract-form/RentBasisFields.svelte:30 | Bugfix 4 (letzter gültiger Monat bleibt gemerkt) ändert, welche Basis der Liegenschaftsverwalter sieht, hat aber kein Szenario. Kein Test schlägt fehl, wenn `keptMonth` in `monthLeft` wieder herausgenommen wird. |
| C-2 | Major | src/lib/contract-form/rent-basis.ts:15 | Bugfix 2 («03.2024.99» wird nicht mehr still als März 2024 gespeichert, sondern abgelehnt) ändert, was der Benutzer sieht, hat aber kein Szenario (keine Beispielzeile im Szenariogrundriss «Ungültige Mietzinsgrundlage wird abgelehnt»). |

## C-1 – Bugfix «letzter gültiger Monat» ohne Szenario und ohne Test der Verdrahtung

Der Fehler ist für den Benutzer sichtbar. Beispiel: Monat 06.2015, verlassen, die Basis Dezember 2010 ist vorbelegt. Dann «März 24» eintippen und verlassen. Auf der Basis vor dem Fix gilt danach `previousMonth = 'März 24'`, und `baseOf('März 24')` ergibt `'2025-12-01'` (Stringvergleich `'2025-12-01' < 'M'`). Danach 03.2024 eintippen: `preselectedBase` hält die Basis 2010-12 für gewählt und lässt sie stehen. Der Liegenschaftsverwalter sieht und speichert damit eine falsche Basis, nämlich Dezember 2010 statt Dezember 2020.

Der neue Unit-Test prüft nur den Helfer `keptMonth` (`src/__tests__/rent-basis.test.ts:73`). Setzt man in `RentBasisFields.svelte:30` wieder `previousMonth = month`, bleiben alle Tests grün. Eine Verhaltensänderung, auch ein für den Benutzer sichtbarer Bugfix, braucht laut CLAUDE.md (Workflow 1, Pflichtliste des Reviews) ein Szenario ohne `@wip`.

Nachweis: Ein Szenario in `contract-edit.feature`, Abschnitt «Die Basis des Landesindex ist nach dem Monat vorbelegt», mit dem Ablauf Monat «2015-06» → ein ungültiger Monat (z. B. «März 24», über `Enter.keyByKey(...).intoAndLeave`) → Monat «2024-03» → «Dann ist als Basis des Landesindex "Dezember 2020 = 100" gewählt». Es schlägt fehl, wenn `keptMonth` herausgenommen wird. Die bestehenden Steps reichen bis auf einen, der wörtlich eintippt, denn `typedMonth` dreht nur JJJJ-MM um.

## C-2 – Bugfix «Monat mit zusätzlichem Teil» ohne Szenario

Vor dem Fix wurde «03.2024.99» gespeichert, und der Mietvertrag zeigte März 2024. Jetzt lehnt das Backend den Wert mit `RENT_BASIS_CPI_MONTH_INVALID` ab (`backend/src/services/rent-basis-index.ts:22`), und am Feld steht die Meldung. Das ist für den Benutzer sichtbar. Abgedeckt ist es nur durch die Unit-Assertion in `src/__tests__/rent-basis.test.ts:107`. Die Ausnahme «No scenario» greift nicht, denn der E2E-Stack kann den Zustand herstellen.

Nachweis: Eine neue Beispielzeile im Szenariogrundriss «Ungültige Mietzinsgrundlage wird abgelehnt» mit dem Monat «03.2024.99» als getippter Text und der Meldung «Bitte geben Sie den Monat als MM.JJJJ ein, zum Beispiel 03.2024 für März 2024.». Auf 372987e schlägt sie fehl, weil dort gespeichert wird. `typedMonth` wandelt solche Eingaben nicht um, die Zeile braucht also einen Monat, der wörtlich getippt wird.

Geprüft: alle 8 geänderten Dateien. Punkt 1: Capture-Listener auf dem Dokument läuft vor `save`. Die frühe Rückkehr bei unverändertem Monat deckt die Zeile «Basis keine» ab (ohne sie würde beim Absenden neu vorbelegt). Das Szenario «Eingabetaste» ist ohne den Fix rot. Punkt 3: `typedOnly` liest `#rentFixedOn` wie zuvor `#billedUntil`. Der DateInput gleicht sein Datum vor `save` in der Capture-Phase ab. Wegen `example` stimmt die Feldmeldung mit der Meldung von `valid()` überein. Das Szenario ist ohne die Prüfung rot, weil «abbrechen» den gespeicherten Tag zeigen muss. Weiter: keine neuen Texte, kein neuer Bildschirmzustand (die Fehlermeldung erscheint an einem Feld, das schon Fehler zeigt), Screenplay-Schichten eingehalten, keine bestehende Stepdefinition gelockert, nichts Fremdes im Diff, ponytail-review ohne Befund.

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: `bun run lint`, `bun run check`, `bun run fitness -- --base origin/main --structure`, `bunx vitest run --changed origin/main` (1626 bestanden), E2E Chromium der Rent-Basis- und «Abgerechnet bis»-Szenarien (36 bestanden), die Rot-Läufe der Unit-Tests zu 2 und 4 und der beiden neuen Szenarien.
- Ob `<svelte:document onsubmitcapture>` in der verwendeten Svelte-Version als Capture-Listener am Dokument gebunden wird, habe ich nur aus dem gemeldeten Rot/Grün-Lauf des Eingabetaste-Szenarios geschlossen, nicht im Svelte-Quellcode geprüft (kein `node_modules`).
