# Code-Review #1527, Slice 1 (`56cb0db..b275914`)

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-1 | Blocker | backend/src/middleware/auth.ts:77, compose.yaml:84ff, docker-compose.prod.yml:79ff | Das Backend bekommt `ALLOWED_EMAILS` in keiner Compose-Datei (nur der Frontend-Dienst, compose.yaml:62, docker-compose.prod.yml:57; deploy/demo/docker-compose.yml setzt es auch nicht für `backend`). In der öffentlichen Demo wird damit jeder Besucher Administrator statt Verwalter. |
| C-2 | Major | backend/src/middleware/auth.ts:75-80, backend/src/services/setup.service.ts | Das Konto aus der Einrichtung bekommt keine `users`-Zeile. Seine Rolle kommt erst aus `sessionUser`, und dort hängt sie an `ALLOWED_EMAILS`. Mit `*` wird es Verwalter, und Dwello hat dann keinen Administrator. |
| C-3 | Major | src/hooks.server.ts:53 | Die beendete Sitzung wird ohne `domain` gelöscht. Das Cookie wurde aber mit `domain: cookieConfig.domain` gesetzt (src/lib/server/auth.ts:85). Bleibt es stehen, leiten `/dashboard` → `/login?error=deactivated` → `/dashboard` endlos weiter. Der bestehende Helfer `clearAuthCookies` wird nicht benutzt. |
| C-4 | Major | src/lib/server/role.ts:31, src/routes/+error.svelte:10,25 | `error(403, m.admin_only_page())` erscheint nirgends: Die Fehlerseite zeigt bei 403 immer `error_403` und dazu den Hinweis «Versuchen Sie es später erneut.». Der neue Text in allen vier `messages/*.json` ist toter Text, und der Verwalter erfährt nicht, warum er die Seite nicht öffnen kann. |
| C-5 | Minor | backend/src/middleware/auth.ts:85-86 | Dass eine Sitzung mit Zugangsschlüssel (MCP) Verwalterrechte bekommt, ist vom Product Owner entschieden, aber durch keinen Test belegt. Ohne den `access-key`-Zweig bekäme `ki-programm@dwello.invalid` still eine Zeile als Administrator; kein Test (access-key.pg, users.pg) würde rot. |

## C-1 (Blocker): Demo-Besucher werden Administrator

`sessionUser` vergibt die Rolle über `process.env.ALLOWED_EMAILS?.trim() === '*'`. Diese Variable steht in compose.yaml und docker-compose.prod.yml nur beim Dienst `frontend`. deploy/demo/docker-compose.yml ergänzt beim `backend` nur `BACKUP_DIR`. Im Demo-Backend ist sie also leer, und der Zweig «in der Entwicklung ohne ALLOWED_EMAILS jede Adresse zum Administrator» (users.pg.test.ts:34) greift.

Das widerspricht #1515, «Decided»: «demo visitors are Verwalter». Folgen: Jeder Besucher darf Benutzer anlegen und deaktivieren, auch alle anderen Besucher und die Konten des Betreibers; nur der letzte Administrator bleibt geschützt. Dazu kann er den Protokoll lesen und löschen, alle Daten exportieren und den Absender ändern.

Der Test setzt `process.env.ALLOWED_EMAILS` im Backend-Prozess selbst. Deshalb zeigt er nicht, was eine Installation wirklich ausliefert.

So zeigt man den Fehler: in `docker compose -f docker-compose.prod.yml -f deploy/demo/docker-compose.yml config` beim Dienst `backend` nach `ALLOWED_EMAILS` suchen; es fehlt. Oder in backend/src/__tests__/compose-prod.test.ts prüfen, dass der Backend-Dienst die Variable bekommt.

Lösung: Die Variable auch an `backend` geben, in compose.yaml und docker-compose.prod.yml, mit einem Test in compose-prod.test.ts. Oder die Demo-Rolle aus einer Variable ableiten, die das Backend schon hat.

## C-2 (Major): Das Einrichtungskonto ist nicht sicher Administrator

#1515, «Proposed» Punkt 5, entschieden: «the account created at the Einrichtung becomes the first Administrator». `setUpFirstAccount` legt nur `local_accounts` an. Die Rolle entsteht erst bei der ersten Anfrage in `sessionUser`, und zwar nach `ALLOWED_EMAILS`, obwohl ein Konto mit Passwort laut README.md:301 gar nicht an diese Liste gebunden ist.

Eine Installation mit `ALLOWED_EMAILS=*` macht ihr Einrichtungskonto deshalb zum Verwalter. Niemand kann dann die Benutzerverwaltung öffnen oder einen Administrator ernennen. Heute ist der Fehler verdeckt, weil das Backend die Variable nicht sieht (C-1). Sobald C-1 behoben ist, tritt er auf.

So zeigt man den Fehler: in users.pg mit `ALLOWED_EMAILS='*'` die Einrichtung über `POST /api/v1/setup` durchspielen und danach mit `callApiAs(email, '/api/v1/users/me', {}, 'local', 'local:<id>')` die Rolle abfragen. Ergebnis: `verwalter`.

Lösung: Die Einrichtung legt die `users`-Zeile als `administrator` in derselben Transaktion an. Die Demo-Regel in `sessionUser` gilt nur für Anbieter-Sitzungen.

## C-3 (Major): Die Sitzung eines deaktivierten Benutzers endet im Browser nicht

`event.cookies.delete(cookieConfig.sessionName, { path: cookieConfig.path })` sendet ein Set-Cookie ohne `Domain`. Die Sitzung wurde aber mit `Domain=<COOKIE_DOMAIN>` gesetzt. Chromium speichert ein Domain-Cookie als eigenes Cookie neben einem gleichnamigen Host-Cookie, also löscht dieses Set-Cookie es nicht.

Was dann passiert:
- Die nächste Anfrage auf `/login?error=deactivated` bringt die Sitzung wieder mit.
- Die Prüfung `pathname === '/login'` leitet nach `/dashboard`.
- `/users/me` antwortet wieder 401, und die Weiterleitung beginnt von vorn: ERR_TOO_MANY_REDIRECTS.

Der Benutzer sieht die Meldung «Ihr Zugang ist deaktiviert» nie. Dasselbe gilt für jede andere 401-Antwort von `/users/me`, etwa nach einem neu gesetzten Passwort (Weiterleitung über `/login?redirectTo=…`), und für die erneute Google-Anmeldung eines deaktivierten Benutzers: Der Callback setzt die Sitzung neu, danach dieselbe Schleife. Das XSRF-Cookie bleibt ebenfalls stehen.

Der Test in hooks.server.test.ts:170 prüft nur, ob der Name in `deleted` steht, nicht die Optionen. Er fängt den Fehler darum nicht.

So zeigt man den Fehler: in Playwright mit Chromium als deaktivierter Benutzer eine Seite öffnen; das ist das @wip-Szenario «deaktivieren» in users-roles.feature. Oder im Unit-Test die Optionen von `delete` mit denen von `setSessionCookie` vergleichen.

Lösung: `clearAuthCookies(event.cookies)` aus src/lib/server/auth.ts aufrufen.

## C-4 (Major): Die Erklärung für Seiten des Administrators erscheint nie

`requireAdministrator` wirft `error(403, m.admin_only_page())`. src/routes/+error.svelte nimmt für den Status 403 aber fest `m.error_403` (Zeile 10, 17) und als Hinweis `m.error_hint_retry()` (Zeile 25). Der Verwalter liest also «Sie haben keinen Zugriff auf diese Seite. Versuchen Sie es später erneut.». Das ist irreführend, denn ein späterer Versuch hilft nicht. Der neue Text `admin_only_page` aus de/fr/it/en wird nie angezeigt.

administrator-pages.test.ts prüft nur `status: 403` und sieht deshalb nicht, was die Seite sagt.

So zeigt man den Fehler: `/config/ki` als Verwalter öffnen, oder `+error.svelte` mit `status 403` und `error.message = admin_only_page` in einem DOM-Test rendern. Angezeigt wird `error_403`.

## Nicht bestätigt

- Vom Aufrufer gemeldet: `bun run lint`, `bun run check`, `bun run fitness -- --base origin/main --structure`, `cd backend && bun run type-check`, `bun run test` (Backend, vor dem letzten Refactoring), `bun test` users.pg / last-administrator / migrations.pg / auth.pg, `bunx vitest run --changed origin/main`, hooks.server / auth-guard / administrator-pages, api-contracts.pg (users-me, user-deactivated). Die gemeldeten Rot-Läufe habe ich nur durch Lesen geprüft. Sie sind plausibel: Jeder neue Test scheitert ohne die geprüfte Zeile.
- Wie Elysia das mehrfach benutzte, benannte Plugin `administrator-only` dedupliziert und wie `as: 'scoped'` in `tenantExportRoutes` wirkt (eingebunden in `tenantRoutes`, backend/src/routes/tenants.ts:102): Gelesen habe ich nur den Code. Ich verlasse mich auf die gemeldeten Läufe der Routentabelle in users.pg.test.ts:209ff (403 je Route) und auf «Verwalter arbeitet» (`/tenants` 200).
- C-3 beruht auf dem Cookie-Verhalten von Chromium (Domain- und Host-Cookie sind verschiedene Cookies), nicht auf einem Lauf. Mit `COOKIE_DOMAIN=localhost` im E2E-Stack nicht geprüft.

Geprüft: Migration 0048 samt Test, die Regel zum letzten Administrator samt advisory lock und Unit-Test, der Einladungslink (Hash, 7 Tage, einmalig, ersetzt den vorigen, nur für aktive Benutzer; in einer Transaktion mit `setLocalAccount`), dass die Schlüssel von `PUT /config` alle auf «Absender und Konto» liegen (src/lib/server/settings.ts) und `update_check` frei bleibt, dass `/logins` vor dem Wächter liegt, dass `GET /ki/model` und `GET /ki-settings` für Übersicht und Rechnungen offen bleiben, dass `backupState` über `/health` frei bleibt, dass MCP nur offene Leserouten ruft, Contracts, Texte in vier Sprachen, offene Entscheidungen aus #1533 nicht bewertet. Das automatische Anlegen einer Zeile als Administrator für eine Adresse aus `ALLOWED_EMAILS` (ausser bei `*`) nehme ich als Designentscheid hin.
