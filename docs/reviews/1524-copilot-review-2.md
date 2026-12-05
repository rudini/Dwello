# Code-Review 1524-copilot, Runde 2 (Delta 43e334a..e3c7ddf)

Geschlossen: C-1, C-2

Keine neuen Befunde.

Geprüft: alle 3 geänderten Dateien.
- C-1: Das neue Szenario hat dieselbe Grundlage wie «Die Basis des Landesindex ist nach dem Monat vorbelegt» und nutzt nur den bestehenden Step `enterCpiMonth`. «März 24» enthält keinen Bindestrich, deshalb tippt `typedMonth` den Text wörtlich ein. Ohne `keptMonth` gilt «März 24» als vorheriger Monat. Dessen Basis ist nicht die gewählte Basis Dezember 2010, also bleibt Dezember 2010 stehen, und das Szenario wird rot. Mit dem Fix ist die Basis vor 03.2024 die von 06.2015 und folgt deshalb dem Monat.
- C-2: «03.2024.99» wird ebenfalls wörtlich getippt. Die Meldung stimmt mit `backend_rent_basis_cpi_month` überein (wie die Zeile «2024-13»). Auf der Basis vor dem Fix würde gespeichert, die Zeile also rot.
- fr: Die Guillemets haben innen U+00A0, vor «;» steht U+00A0. Das entspricht `i18n.test.ts:60-66` und `docs/design/i18n-begriffe.md`. en: Die “ ” sind durch « » ersetzt. Das ist nur Typografie, der Wortlaut ändert sich nicht.
- Im Delta ist nichts Fremdes, keine Stepdefinition ist gelockert, und es gibt keine neuen Texte oder Bildschirmzustände.

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: die Rot-Läufe der beiden neuen Szenarien mit herausgenommenem Fix (C-1: `previousMonth = month`; C-2: monthDay wandelt trotz zusätzlichem Teil um), danach grün (21 Rent-Basis-Szenarien), `bunx vitest run` (5148 Tests, darin `i18n.test.ts`), `bun run lint`, `bun run check`.
