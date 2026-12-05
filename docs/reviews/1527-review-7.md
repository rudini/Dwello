# Code-Review #1527, Runde 7 (Abschluss vor dem Push) @ 53f8ce4

Vorheriger Bericht: `docs/reviews/1527-review-6.md`. Umfang: bcd5d09, der Merge 957a6f6 (Konfliktauflösung, `--remerge-diff`), fe007bd und 53f8ce4.

| ID | Schwere | Datei:Zeile | Befund |
|---|---|---|---|
| C-18 | Minor | `src/routes/config/+page.svelte:51` | Offen aus Runde 5 und 6: Die Demo-Variante des Administrator-Hinweises (ohne `settings_administrator_ask`) hat kein Szenario in `demo.feature` und keinen `No scenario: <reason>`. Dieser Delta ändert daran nichts. |

Geschlossen: C-19

Keine neuen Befunde (C-20 nicht vergeben).

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: `bun run lint`, `bun run check`, Backend-Type-Check, `vitest --changed origin/main` (1437 bestanden), e2e-areas-Test (28 bestanden), `fitness --structure` (0 Fehler, Health 86.9), Backend `migrations.pg` und `users.pg` (81 bestanden). Die volle Backend-Suite lief noch. Den fallow-Wert (Fan-in p95 13, Score 86.9) habe ich nicht nachgerechnet.
- Nicht gelaufen: der Test in `migrations.pg.test.ts:380` mit dem neuen Namen. Gelesen: `withoutDescriptions` filtert mit `endsWith('0050_users.sql')` (Zeile 47). Der Name ist eindeutig, und `0050_users.sql` ist laut Dateiname die letzte Migration. Eine Datenbank, die das alte `0048_users.sql` dieses Branches schon angewendet hat (lokale Entwicklung), würde `0050_users.sql` erneut ausführen und an `CREATE TABLE users` scheitern. `main` hatte die Migration nie, ausgelieferte Installationen trifft das also nicht.

Geprüft: (1) Merge 957a6f6: In allen vier `messages/*.json` sind die Schlüssel abgeglichen gegen die Merge-Basis und beide Eltern. Jeder Schlüssel, den `main` hinzugefügt hat, ist vorhanden, kein Schlüssel des Branches fehlt, und es gibt keine Duplikate. Je 2793 Schlüssel. Von den Schlüsseln aus `main` fehlen nur `audit_privacy_demo` und `demo_notice_key`, und nirgends in `src`, `backend`, `tests` oder `messages` verweist noch etwas auf sie. Jede Zeile des Merges stammt unverändert aus einem Elternteil. Jede Wertänderung beider Seiten gegenüber der Basis ist erhalten. Das JSON ist gültig. (2) fe007bd ist eine reine Umbenennung (similarity 100 %). Ausserhalb von `docs/reviews` und `docs/archive` verweist nichts mehr auf `0048_users`. `0050_users.sql` braucht nur `local_accounts`. `0048_rent_basis.sql` ändert nur `rental_contracts`, `0049_handover_protocol.sql` ändert nur `documents`, keine der beiden berührt `users`. (3) 53f8ce4: Die 5 Tests und ihre Helfer stehen unverändert in `users-page.test.ts:143-235`, umbenannt sind nur `load`/`actions` in `invitePage`/`inviteActions`. Prettier hat eine Zeile umbrochen. Die Namen kollidieren auf oberster Ebene nicht, `form` in `submit` ist lokal. Auf `invitation-page.test.ts` verweist nichts mehr. (4) bcd5d09: Das `beforeEach` steht jetzt im `describe` «Seite «Benutzer»». Die Tests der Einladungsseite montieren nur `InvitePage` und brauchen `submits` nicht.
