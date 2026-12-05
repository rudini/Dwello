# Code-Review #1527, Slice 2 (`b275914..7670651`), Runde 2

Geschlossen: C-1, C-2, C-3, C-4, C-5

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-6 | Blocker | backend/src/services/user.service.ts:33-39, backend/src/middleware/roles.ts:42-43 | «Benutzer entfernen» löscht die `users`-Zeile. Steht die Adresse noch in `ALLOWED_EMAILS` (bei Google laut docs/installation.md:64 Pflicht), legt `sessionUser` bei der nächsten Anfrage mit Google eine neue Zeile als **Administrator** an. Ein entfernter Verwalter kommt so als Administrator zurück, schon mit einer noch gültigen Sitzung. |
| C-7 | Major | backend/src/middleware/roles.ts:30-32 | Die Muster für `ki-settings`, `ki/model` und `update` enden mit `$`. Elysia nimmt aber auch einen Pfad mit `/` am Ende an (`strictPath` ist standardmässig aus). Mit `PUT /api/v1/ki-settings/` kommt ein Verwalter an der Sperre vorbei. Erreichbar ist das über einen Proxy des BFF mit `[id]`, zum Beispiel `PUT /api/buildings/..%2Fki-settings%2F`. In Slice 1 hatte das Plugin pro Route diese Lücke nicht. |
| C-8 | Major | tests/a11y/screens.json:1071-1078, accessibility.feature, sprachen-bildschirme.feature | Der neue Zustand von #1533 fehlt in allen drei Listen: die Benutzerseite mit einem deaktivierten Benutzer (eigene Knöpfe «Benutzer entfernen», «Aktivieren») und dem offenen Dialog «Benutzer entfernen». Für andere Dialoge gibt es eigene Zeilen (`key-revoke-dialog`, `anonymise-dialog`). `default` legt keinen Benutzer an und zeigt diese Zeile deshalb nicht. |
| C-9 | Minor | messages/*.json:194 (`backup_setup_ask_admin`) | Der Text steht in allen vier Sprachen, wird aber nirgends benutzt. Der Hinweis auf der Übersicht aus Fachreview V-1 (Sicherung noch nicht eingerichtet, Verwalter angemeldet) fehlt, ebenso das vorgeschlagene Szenario. |
| C-10 | Minor | messages/de.json:227 (`privacy_users_2`), docs/data-model.md:535 | «Solange ein Einladungslink gilt, speichert Dwello ihn …»: Der Hash eines abgelaufenen Links bleibt aber gespeichert. `invitation_hash` wird nur beim Einlösen geleert (invitation.service.ts:501), nicht beim Ablauf. Die Datenschutzerklärung sagt damit am Rand etwas Falsches, ebenso der Kommentar «both cleared once it is used». |
| C-11 | Minor | src/routes/tenants/[id]/export/+server.ts:11 | Öffnet ein Verwalter den Export-Link direkt, antwortet das Backend mit 403, und die Seite zeigt daraus 500 «unerwarteter Fehler». Statt `admin_only_page` sieht er also einen Hinweis, der nicht stimmt. Kein Test zeigt den Fall. |
| C-12 | Minor | docs/api-specification.md:266, docs/data-model.md:539 | Zwei Dokumente sind nicht nachgeführt. In der API-Spezifikation steht noch der Rollenwert `verwalter` statt `manager`. Das Datenmodell nennt `middleware/auth.ts` statt `roles.ts` und lässt weg, dass ein Konto mit Passwort immer Administrator wird. |
| C-13 | Minor | src/__tests__/users-page.test.ts:60-66 | Der Test liest die Antwort von `PATCH /users/:id` aus `user-added.json`. Das ist der Vertrag von `POST` (mit `invitation`). `PATCH` hat keinen eigenen Vertrag, und api-contracts.pg prüft seine Erfolgsantwort nicht. |

## C-6 (Blocker): Ein entfernter Benutzer kommt als Administrator zurück

`removeUser` löscht die Zeile und das Konto mit Passwort. Bei einer Sitzung mit Passwort greift danach `localSessionHolds` (Konto weg, 401), bei Google nicht. `roleFor` ruft `sessionUser(email, 'google')` auf, und weil `ALLOWED_EMAILS` eine Liste und nicht `*` ist, gilt `demoVisitor === false`. `insert … role: 'administrator' … onConflictDoNothing()` legt die Person deshalb neu als Administrator an.

Das passiert in zwei Fällen:

- **Noch offene Sitzung:** Der Benutzer wurde deaktiviert und entfernt, bevor er die nächste Anfrage gemacht hat. Sein JWT gilt bis `JWT_EXPIRY`, und die nächste Seite gibt ihm die Rolle Administrator.
- **Neue Anmeldung mit Google:** Seine Adresse steht weiter in `ALLOWED_EMAILS`. Das verlangt docs/installation.md:64 ausdrücklich («with Google their address must be in this list too»), und beim Entfernen nimmt sie niemand heraus.

Das widerspricht #1533, Punkt 2 (Entfernen soll den Zugang beenden), und #1515, Punkt 5 (nur ein Administrator vergibt Rollen). Auch der Bestätigungstext stimmt dann nicht («Soll die Person Dwello später wieder nutzen, fügen Sie sie neu hinzu»), und die Datenschutzerklärung (`privacy_users_2`) nennt keine solche Rückkehr.

Dieselbe Ursache hat noch eine Folge, die mit der Anleitung in diesem Bereich sichtbar wird: Trägt der Betreiber die Adresse zuerst in `ALLOWED_EMAILS` ein und meldet sich die Person an, bevor ein Administrator sie hinzufügt, wird sie Administrator.

So zeigt man den Fehler, in users.pg:
1. `withUser('weg', 'manager', false)` anlegen und als Administrator `DELETE /api/v1/users/:id` senden.
2. `callApiAs(email, '/api/v1/users/me')` aufrufen (Anbieter Google, `ALLOWED_EMAILS` leer oder eine Liste).
3. Ergebnis: `{ role: 'administrator' }`.

Möglicher Weg: Als Administrator nur anlegen, solange es noch keinen aktiven Administrator gibt (Bootstrap), sonst die Sitzung ohne Zeile ablehnen (401). Oder das Entfernen hinterlässt eine Sperre der Adresse. Die Entscheidung liegt beim Aufrufer. Der Test oben gehört in beiden Fällen dazu.

## C-7 (Major): Die Sperre der Administrator-Routen lässt sich mit einem Schrägstrich am Ende umgehen

`roleFor` prüft `${request.method} ${pathname}` gegen die Liste in roles.ts. Dort sind drei Muster am Pfadende verankert:

```
/^(PUT|POST) \/api\/v1\/ki-settings(\/check)?$/,
/^POST \/api\/v1\/ki\/model$/,
/^POST \/api\/v1\/update$/,
```

Elysia meldet jede Route ohne `strictPath` auch mit `/` am Ende an. Das sieht man im Repo selbst: Die BFF ruft `/api/v1/users` auf, obwohl die Route als `.get('/')` unter dem Präfix steht. Damit erreicht `PUT /api/v1/ki-settings/` den Handler von `PUT /ki-settings`, aber kein Muster trifft zu.

Der Weg dahin: Die Proxys der BFF setzen `params.id` ungekodiert ein (`forwardRequest(\`/buildings/${params.id}\`, 'PUT', …)`). SvelteKit dekodiert in Parametern auch `%2F`, und `fetch` löst `..` auf. Ein angemeldeter Verwalter mit seinem eigenen XSRF-Token sendet also `PUT /api/buildings/..%2Fki-settings%2F` mit einem KI-Body und ändert die KI-Einstellung. Zum Beispiel stellt er einen fremden, OpenAI-kompatiblen Endpunkt ein, und danach gehen die Belege dorthin. Das Durchreichen des Pfads gab es schon vorher, die Lücke im Muster ist neu: In Slice 1 schützte `administratorOnly` jede Route selbst.

So zeigt man den Fehler: In users.pg zur Liste `ADMINISTRATOR_ONLY` die Zeilen `['PUT', '/api/v1/ki-settings/', {...}]` und `['POST', '/api/v1/update/']` hinzufügen. Erwartet wird 403, die Antwort kommt vom Handler. Lösung: in den drei Mustern `\/?$` statt `$`. Oder `pathname` vor dem Vergleich ohne `/` am Ende prüfen.

## C-8 (Major): Der Zustand «Benutzer entfernen» fehlt in den A11y- und Sprachlisten

CLAUDE.md, «Process»: Jeder neue Zustand mit eigenen Bedienelementen bekommt eine Zeile in tests/a11y/screens.json, accessibility.feature und sprachen-bildschirme.feature. `config-users` führt nur `default`, `users-link`, `users-confirm` und `verwalter`.

Für `default` legt `userFor` (tests/e2e/fixtures/screens.ts:121) keinen Benutzer an. Die Liste zeigt dann nur aktive Administratoren. Die Zeile eines deaktivierten Benutzers (Knöpfe «Wieder aktivieren» und «Benutzer entfernen») und der Dialog mit `users_remove_confirm` laufen deshalb weder durch axe noch durch die Sprachprüfung. Der Dialog ist ein eigener Zustand mit eigenem Text, wie `key-revoke-dialog`, und kein zweites Aussehen von `users-confirm`.

So zeigt man den Fehler: `grep -n remove tests/a11y/screens.json` findet nichts. Lösung: ein Zustand, zum Beispiel `users-remove-dialog`, der einen deaktivierten Benutzer anlegt und den Dialog öffnet, eingetragen in allen drei Dateien.

## Nicht bestätigt

- Vom Aufrufer gemeldet: `bun run lint`, `bun run check`, `bun run fitness -- --base origin/main --structure` (1 Warnung zur PR-Grösse), `cd backend && bun run type-check`, `bunx vitest run --changed origin/main` (1328 bestanden), Backend `bun test` von users.pg, setup.pg, compose-prod, auth.pg, migrations.pg, last-administrator, api-contracts.pg, local-account.pg und den Routentests (users.pg nach dem Aufteilen der Module: 52 bestanden), E2E auf dem Commit vor dem Aufteilen (users-roles 21/21, 15 betroffene Features 488/490, Zeilen für axe und Sprachen 22/22). Der neue Lauf auf 7670651 ist laut Aufrufer noch nicht fertig. Die Rot-Läufe habe ich nur durch Lesen geprüft: Jeder neue Test scheitert ohne die Zeile, die er prüft.
- C-7 nur durch Lesen: Dass Elysia `strictPath: false` als Standard hat und dass SvelteKit `%2F` in Parametern dekodiert, habe ich nicht ausgeführt. Im Worktree gibt es kein `node_modules`, und Tests laufen hier nicht. Die erste Hälfte stützt das Repo selbst: `fetch(API())` in src/lib/server/users.ts erreicht `.get('/')`.
- Der Aufrufer schreibt, settings.feature:82 warte noch auf die Freigabe. Im Body von #1533 steht aber unter «Decided» (2026-12-05) bereits «Spec change approved» für alle drei Zeilen (privacy.feature:75, terms.feature:34, settings.feature:82). Ob diese Delegation für `Spec change approved` in der CI reicht, habe ich nicht geprüft.

Geprüft: Diff der Rollen-Middleware gegenüber dem Stand vor Slice 1 (Routen fast unverändert), Schutz der Einstellungsseiten im Layout und Reihenfolge seines Fehlers, Seite des Einladungslinks, Benutzerseite, Bestätigung der eigenen Änderungen, Texte in vier Sprachen (gleiche Schlüssel, Rechtstexte wortgleich mit #1533 Punkt 4, Rollennamen nach Punkt 5), Glossar, Verträge, Szenario users-roles (Screenplay-Schichten, Isolation bei `@frische-installation`, zuerst eine positive Prüfung vor jeder negativen).
