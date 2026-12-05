# API-Verträge zwischen BFF und Backend

Jede Datei ist eine Beispielantwort des Backends mit genau den Feldern, die das Frontend liest.

- Die Frontend-Unit-Tests antworten mit diesen Beispielen statt mit eigenen Fakes (z.B. `src/__tests__/statement-mapping.test.ts`).
- `backend/src/__tests__/api-contracts.pg.test.ts` prüft gegen die echte API, dass jedes Feld des Beispiels mit demselben JSON-Typ geliefert wird.

Optionale Felder sind in den Testdaten gefüllt: Liefert die API `null`, prüft der Test den Typ nicht.

Eine Zählung mit `count(*)` in Drizzles `sql<number>` liefert PostgreSQL als String, trotz des Typs. Wandelt der Service sie nicht mit `Number()` (wie `building.service.ts`), steht sie im Beispiel als String (`category.json`), und das Frontend wandelt sie.

Ändert das Backend ein Feld, scheitert der Vertragstest; braucht das Frontend ein neues Feld, kommt es zuerst ins Beispiel.

| Datei | Endpunkt |
|---|---|
| `statement.json` | `GET /api/v1/statements/:id` |
| `invoices-for-statement.json` | `GET /api/v1/invoices/for-statement/:buildingId` (die Rechnungen, die die Abrechnung nimmt, Schritt 2 des Assistenten, #686) |
| `report-reconciliation.json` | `GET /api/v1/reports/reconciliation` (Kostenabstimmung einer Periode, #1126) |
| `payment-import.json`, `payment-import-imported.json`, `payment-import-refused.json` | `POST /api/v1/statements/payment-import` (Bankauszug hochladen: vorgeschlagen und übernommen, schon übernommen, abgelehnt, #1516) |
| `report-annual.json` | `GET /api/v1/reports/annual` (Jahresbericht eines Gebäudes und Kalenderjahres, #1409) |
| `report-periods.json` | `GET /api/v1/reports/reconciliations` (die Perioden der Berichte, #1126) |
| `statement-run-reconciliation.json` | `GET /api/v1/statements/run-reconciliation` (Kostenabstimmung der Vorschau, #1126) |
| `auth-password-available.json` | `GET /api/v1/auth/password` (gibt es ein Konto mit Passwort, #576) |
| `auth-password.json` | `POST /api/v1/auth/password` mit richtigem Passwort |
| `auth-password-invalid.json` | `POST /api/v1/auth/password` mit falschem Passwort (401) |
| `auth-password-locked.json` | `POST /api/v1/auth/password` nach 5 Fehlversuchen (423, Sperre) |
| `users-me.json` | `GET /api/v1/users/me` (Rolle der angemeldeten Person, #1527) |
| `user-deactivated.json` | jede Anfrage eines deaktivierten Benutzers (401), `POST /api/v1/auth/password` (403, #1527) |
| `users.json` | `GET /api/v1/users` (die Benutzer, #1527) |
| `user.json` | `PATCH /api/v1/users/:id` (Rolle oder Status geändert) |
| `user-added.json` | `POST /api/v1/users` (201, mit dem Token des Einladungslinks) |
| `user-last-administrator.json` | `PATCH /api/v1/users/:id` des letzten aktiven Administrators (409) |
| `invitation.json` | `GET /api/v1/invitations/:token` (die Adresse des Einladungslinks) |
| `invitation-invalid.json` | `GET`/`POST /api/v1/invitations/:token` eines Links, der nicht mehr gilt (404) |
| `setup-needed.json` | `GET /api/v1/setup` (ist Dwello noch einzurichten, #577) |
| `setup.json` | `POST /api/v1/setup` mit dem Einrichtungscode (201, das erste Konto mit Passwort) |
| `setup-code-invalid.json` | `POST /api/v1/setup` mit falschem Einrichtungscode (403) |
| `setup-locked.json` | `POST /api/v1/setup` nach 5 falschen Einrichtungscodes (423) |
| `handover-start.json` | `GET /api/v1/contracts/:id/handover/:kind` (womit das Formular des Übergabeprotokolls beginnt, #1521) |
| `setup-done.json` | `POST /api/v1/setup`, wenn es schon ein Konto mit Passwort gibt (409) |
| `ki-settings.json` | `GET /api/v1/ki-settings` (die KI der Einstellungen, ohne den API-Schlüssel, #580) |
| `ki-settings-incomplete.json` | `PUT /api/v1/ki-settings` mit einem Anbieter ohne Namen und Bestätigung (422) |
| `ki-settings-check.json` | `POST /api/v1/ki-settings/check` («Verbindung prüfen») |
| `ki-model-loading.json` | `GET /api/v1/ki/model`, während das Modell der lokalen KI lädt (#577) |
| `statement-payment-reset.json` | `POST /api/v1/statements/:id/payment-reset` (die Abrechnung mit dem Zurücksetzen im Verlauf) |
| `statement-paid-date-refused.json` | `PUT /api/v1/statements/:id/status` mit einem Zahlungsdatum vor dem Abrechnungsdatum |
| `statement-send-refused.json` | `POST /api/v1/statements/:id/send`, wenn die E-Mail an einen Mieter mit Korrespondenzkanal E-Mail nicht hinausgeht (400) |
| `building-new-defaults.json` | `GET /api/v1/buildings/new-defaults` (was das Formular für ein neues Gebäude vorschlägt: die Abrechnungsperiode der meisten Gebäude, #1088) |
| `building-contracts.json` | `GET /api/v1/contracts?buildingId=…` |
| `contract-missing-statements.json` | `GET /api/v1/contracts/:id/missing-statements` (fehlende Abrechnungen am Mietvertrag: die ganzen Perioden der Abrechnungsperiode des Gebäudes ohne Abrechnung, `outside` wenn nur ausserhalb von Dwello abzurechnen, H-28, #1088) |
| `contracts-missing-statements.json` | `GET /api/v1/contracts/missing-statements` (je Mietvertrag die Tage abgelaufener Perioden ohne Abrechnung, Mietvertragsliste und Übersicht, H-28; im Beispiel steht `c1` für eine Mietvertrags-ID) |
| `statement-run-defaults.json` | `GET /api/v1/statements/run-defaults?buildingId=…&periodStart=…&periodEnd=…` (Vorgaben des Abrechnungs-Assistenten aus einem Link oder den Einstellungen, A-10, H-28) |
| `statement-counts.json` | `GET /api/v1/statements/counts` (Anzahl Abrechnungen je Status für die Filter der Abrechnungsliste) |
| `statement-run.json` | `GET /api/v1/statements/run?buildingId=…&periodStart=…&periodEnd=…` (Lauf einer Abrechnungsperiode: die Mietverträge mit Mietstagen darin und ob sie schon abgerechnet sind, die «Abgerechnet bis» abdeckt, und die Abrechnungsperiode des Gebäudes, wenn der Lauf nicht dazu passt (#1088); H-28) |
| `contract-agreements.json` | `GET /api/v1/contracts/:id/agreements?periodStart=…&periodEnd=…` (Kategorien mit Kosten in der Periode und ob der Mietvertrag sie vereinbart, #91) |
| `contracts.json` | `GET /api/v1/contracts` (Mietvertragsliste, Übersicht) |
| `apartments.json` | `GET /api/v1/apartments` (Wohnungsliste, Gebäude, Übersicht) |
| `apartment-move-outs.json` | `GET /api/v1/apartments/move-outs?buildingId=…` (je Wohnung der Auszug bis zur Schlussabrechnung, für Wohnungsliste und Gebäude; nur Wohnungen mit Auszug, #664) |
| `period-statements.json` | `GET /api/v1/statements?periodStart=…&periodEnd=…` (Übersicht), `?contractId=…` (fehlende Abrechnungen am Mietvertrag, Abrechnungen, die sein Löschen sperren) |
| `heating-profiles.json` | `GET /api/v1/heating-profiles` (Namen der Heizprofile und wann sie zuletzt bearbeitet wurden, Vorschau des Assistenten) |
| `statement-preview.json` | `POST /api/v1/statements/preview` |
| `statement-changed-invoices.json` | `GET /api/v1/statements/:id/changed-invoices` (Rechnungen der Periode, die die Abrechnung nicht so abrechnet, wie sie jetzt sind) |
| `invoice-statements.json` | `GET /api/v1/invoices/:id/statements` (Perioden mit Abrechnungen mit und ohne diese Rechnung) |
| `invoice-completeness.json` | `GET /api/v1/invoices/completeness/:buildingId` |
| `invoice.json` | `GET /api/v1/invoices/:id` |
| `invoice-extraction.json` | `POST /api/v1/invoices/extract` (was die KI aus einer hochgeladenen Datei liest) |
| `building.json` | `GET /api/v1/buildings/:id` |
| `fuel-stocks.json` | `GET /api/v1/buildings/:id/fuel-stocks` |
| `tenant.json` | `GET /api/v1/tenants/:id` |
| `buildings.json` | `GET /api/v1/buildings` |
| `tenants.json` | `GET /api/v1/tenants` |
| `config.json` | `GET /api/v1/config` (Einstellungen, Übersicht) |
| `category.json` | `GET /api/v1/categories/:id` (eigene Kategorie) |
| `category-proposal.json` | `POST /api/v1/categories/propose` (Vorschlag der KI für eine neue Kategorie) |
| `documents.json` | `GET /api/v1/documents` (Dokumente eines Mieters, Dokumentenliste) |
| `mail-transport.json` | `GET /api/v1/mail-transport` (Mailversand für die Datenschutzerklärung) |
| `document-not-deletable.json` | `DELETE /api/v1/documents/:id` einer Mahnung (409) |
| `document-uploaded.json` | `POST /api/v1/tenants/:id/documents` (Dokument hochladen) |
| `document-refused.json` | `POST /api/v1/tenants/:id/documents` mit einer zu grossen Datei (400) |
| `contract-end-refused.json` | `PUT /api/v1/contracts/:id` mit Vertragsdaten, die die abgerechneten Tage einer Abrechnung ändern (409) |
| `building-apartment-number-taken.json` | `POST /api/v1/buildings` mit Wohnungen, deren Wohnungsnummer zweimal vorkommt (409, #479) |
| `contract-delete-refused.json` | `DELETE /api/v1/contracts/:id?confirmMistake=true` eines Mietvertrags mit Abrechnung (409) |
| `statement-pdf-refused.json` | `GET /api/v1/statements/:id/pdf` einer Abrechnung, die es nicht gibt (404) |
| `reminder-paid-refused.json` | `PUT /api/v1/documents/:id/sent` einer Mahnung «Zu versenden», deren Abrechnung inzwischen bezahlt ist (400, #449; `reminders.pg.test.ts`) |
| `statement-pdf-creditor-refused.json` | `POST /api/v1/statements/:id/generate-pdf` einer Abrechnung mit Zahlteil, solange Name, PLZ oder Ort der Firmenadresse fehlen (400, #450); dieselbe Antwort gibt `PUT /api/v1/documents/:id/sent` einer Mahnung «Zu versenden» (`reminders.pg.test.ts`) |
| `statement-calculation-refused.json` | `POST /api/v1/statements/preview` für einen Mietvertrag, den die Berechnung nicht lesen kann (400) |
| `statement-pdf-failed.json` | `POST /api/v1/statements/:id/generate-pdf`, die aus einem unerwarteten Grund scheitert (500) |
| `validation-refused.json` | jede Anfrage, die das Schema verletzt, z.B. `POST /api/v1/statements/preview` mit einer Zahl als `contractId` (422) |
| `audit-log.json` | `GET /api/v1/audit-log` (Protokoll unter «Einstellungen», neuste zuerst) |
| `tenant-export.json` | `GET /api/v1/tenants/:id/export` (#435: Name der ZIP-Datei, ihre Datendatei und ihre Dateien; das BFF schreibt `data` unverändert) |
| `data-export.json` | `GET /api/v1/export?language=` (#496: Name der ZIP-Datei, Datendatei, Tabellen als Zeilen, die Tabelle des Protokolls, deren Eintrag das BFF einsetzt, und die Dateien) |
| `update.json` | `GET /api/v1/update` (#1453: ob die Installation nach neuen Versionen fragt, die neueste Version und ob es den Update-Dienst gibt) |
| `update-checks.json` | `GET /api/v1/update/checks` (#1453: öffentlich, ob die Installation GitHub nach neuen Versionen fragt; die Datenschutzerklärung nennt GitHub dann) |
