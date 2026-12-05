# Code-Review #1527, Runde 3 (Delta `7670651..c28e3a8`)

Geschlossen: C-6, C-7, C-8, C-9, C-12, C-13

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-10 | Minor | backend/src/middleware/roles.ts:45-46, messages/de.json:226 (`privacy_users_2`), docs/data-model.md:535 | Nur zum Teil behoben. Der Hash eines abgelaufenen Einladungslinks wird jetzt erst bei der nächsten Anfrage mit Sitzung gelöscht, nicht beim Ablauf. Dwello wird nur wenige Male im Jahr benutzt. Meldet sich nach dem Ablauf monatelang niemand an, bleibt der Hash so lange gespeichert. «Solange ein Einladungslink gilt, speichert Dwello ihn …» und «cleared once it … ran out» stimmen deshalb am Rand weiter nicht. Möglicher Weg: den Text an das tatsächliche Verhalten anpassen, also «bis zur nächsten Anmeldung nach dem Ablauf» (dafür ist ein Fachreview des Rechtstexts nötig). |
| C-11 | Minor | src/routes/tenants/[id]/export/+server.ts:11 | Unverändert offen, wie vom Aufrufer gesagt: Öffnet ein Verwalter die URL des Exports, zeigt Dwello eine 500-Seite, das Backend antwortet aber mit 403. |

Für das Delta gibt es keinen Blocker und keinen Major.

## Zu den geschlossenen IDs

- **C-6:** `removeUser` lehnt mit 409 `USER_LISTED` ab, solange `ALLOWED_EMAILS` die Adresse nennt. Die Liste wird gleich geprüft wie in `isAllowed`: durch Komma getrennt, ohne Leerzeichen, ohne Rücksicht auf Gross- und Kleinschreibung. Der Test verwendet Grossbuchstaben und eine zweite Adresse, `afterEach` setzt die Umgebungsvariable zurück. Ohne die neue Prüfung antwortet die Route mit 204, der Test wäre also rot. Laut compose.yaml:62/104 und docker-compose.prod.yml:57/102 bekommen Frontend und Backend beide `ALLOWED_EMAILS`. Die Prüfung greift deshalb auch in Produktion. Einen anderen Weg, auf dem eine entfernte Person eine Zeile mit mehr Rechten zurückbekommt, habe ich nicht gefunden:
  - Eine noch gültige Google-Sitzung, nachdem der Betreiber die Adresse gestrichen hat: Das BFF prüft `isAllowed` bei jeder Anfrage (hooks.server.ts:76-77) und behandelt sie wie keine Sitzung.
  - `ALLOWED_EMAILS=*`: Die Person kommt als Verwalter zurück, nicht als Administrator.
  - Leere Liste in Produktion mit Anbieter: `init` bricht ab.
  - Konto mit Passwort: Das Konto wird mitgelöscht, `localSessionHolds` antwortet mit 401.
  - Zugangsschlüssel: haben immer die Rechte eines Verwalters.
  - Ein Benutzer, der erst nach dem Entfernen in die Liste kommt: Diese Regel hat der Product Owner bestätigt, der Aufrufer hat diesen Teil abgelehnt.
- **C-7:** Der Vergleich nutzt jetzt `route` aus dem Kontext von Elysia, also das Muster der Route (`/api/v1/tenants/:id/export`), nicht mehr den Pfad der Anfrage. Die Muster lassen zusätzlich ein `/` am Ende zu. Die neuen Zeilen in users.pg mit `/` am Ende laufen über `app.handle` durch die echte Middleware. Ohne die Änderung käme die Antwort vom Handler statt 403. Die Zeilen für den Mieter-Export mit UUIDs (users.pg:295-296) prüfen das Muster mit `:id`.
- **C-8:** `users-remove` steht in allen drei Listen und in `stateMeanings`. `userFor` legt dafür einen deaktivierten Verwalter an, und der Zustand öffnet den Dialog und wartet auf `users-confirm-message` im Dialog (+page.svelte:162).
- **C-9:** Kein Code verweist mehr auf `invite_invalid` oder `backup_setup_ask_admin`.
- **C-12:** Beide Dokumente sind nachgeführt.
- **C-13:** `user.json` entspricht der Antwort von `PATCH`. api-contracts.pg prüft sie, users-page.test liest sie.
- Die Umbenennung des Schritts ist nötig, weil apartment-detail.steps.ts:125 denselben Text schon hat. users-roles.feature gibt es auf `origin/main` noch nicht, die Zeile ist also frei.
- Die drei freigegebenen Zeilen stimmen wörtlich mit `privacy_controller_1`, `terms_responsibility_5` und der neuen Gruppe überein.
- Die Aufteilung in user-removal.service.ts und user.service.ts hat kein Verhalten geändert.
- ponytail-review auf das Delta: Lean already. Ship.

## Nicht bestätigt

- Vom Aufrufer gemeldet:
  - `bun run lint`, `bun run check`
  - `bun run fitness -- --base origin/main --structure` (0 Fehler, 1 Warnung zur PR-Grösse)
  - `cd backend && bun run type-check`
  - users.pg: 58 bestanden, die Zeilen zu C-7 und die Tests zu C-6 und C-10 vorher rot gesehen
  - api-contracts.pg und auth.pg: zusammen 397 bestanden
  - `bunx vitest run --changed origin/main`: 1328 bestanden
  - E2E auf 7670651: 267/270, nur die 3 seither freigegebenen Zeilen rot; axe und Sprachen 24/24

  Der E2E-Lauf auf c28e3a8 lief laut Aufrufer noch. Die neue Zeile `config-users users-remove` ist deshalb nicht bestätigt. Rot-Läufe habe ich nur durch Lesen beurteilt.
- Dass Elysia 1.4 `route` schon im `derive` setzt und für den Pfad mit `/` am Ende das ursprüngliche Muster meldet, habe ich nur aus den Testzeilen geschlossen, die der Aufrufer als grün meldet. Ausgeführt habe ich es nicht.
- Das neue Verhalten (die Meldung `backend_user_listed`) hat kein Szenario. Im E2E-Stack steht nur die Adresse des angemeldeten Administrators in `ALLOWED_EMAILS` (playwright.config.ts:61). Für ein Szenario müsste ein anderer Administrator diesen globalen Datensatz deaktivieren. Ein `No scenario: <Grund>` ist darum vertretbar, muss aber im Text des Pull Requests stehen. Den Pull Request habe ich nicht gesehen.
- `backend_user_listed` ist ein neuer Text mit Fachbegriffen («Betreiber», «Einstellungsdatei»). Ob `fach-reviewer` ihn gelesen hat, ist im Worktree nicht zu sehen. Die Begriffe stimmen mit dem Glossar (Zeile 282) und mit den bestehenden Texten `ki_settings_locked` und `privacy_controller_none` überein. backend-codes.test prüft, dass der Schlüssel in allen vier Sprachen vorhanden ist.
- Die Freigabe der drei Szenariozeilen in #1533 «Decided» habe ich nicht im Issue nachgesehen, nur die Angabe des Aufrufers und Runde 2 übernommen.
