# Code-Review #1521 Übergabeprotokoll, Runde 2 (Abschlussrunde vor dem Push)

Bereich: `git show e5b74b9ba` (Fixes aus dem Feature-Review) und Merge `3350c60e4` (`origin/main`). Worktree: `/tmp/claude-0/s/397426788397/scratchpad/review-1521-code2`. Vorheriger Bericht: `docs/reviews/1521-review-1.md`.

| ID | Schwere | Datei:Zeile | Befund |
|---|---|---|---|
| C-2 | Minor | `backend/src/services/handover-protocol.service.ts:39` | Weiterhin offen: Das ist eine Kopie von `sizeOn` (`prorating.service.ts:321`). |
| C-6 | Minor | `src/lib/server/handover.ts:90` | Weiterhin offen: Jede Antwort des Backends, die nicht ok ist, wird als «nicht geantwortet» gemeldet. Für diesen Zweig gibt es keinen Test auf unterer Ebene. |
| C-7 | Minor | `src/routes/handover/HandoverForm.svelte:46`, `messages/*.json` `handover_created_toast` | Weiterhin offen: Der Toast hat jetzt den Wortlaut von Fachreview 1521-2 V-10. Diesen Wortlaut legt aber kein Test fest. CLAUDE.md, Workflow 1, verlangt für Texte, die ein Fachreview wörtlich vorgibt: «pin them in a test». `grep` findet `handover_created_toast` in keinem Test. |
| C-8 | Minor | `src/routes/tenants/[id]/TenantDocumentRow.svelte:17-21` | Weiterhin offen: Für den Zweig «Erstellt am … um …» gibt es keinen DOM-Test. |
| C-10 | Minor | `src/lib/server/handover.ts:41-43` mit `backend/src/routes/handover-protocols.ts:55` | Das BFF nimmt jede ganze Zahl ab 0 als Schlüsselzahl an. Das Backend lehnt alles über 999 mit 400 ab. Bei «1000» bekommt der Verwalter deshalb `handover_create_failed` («… weil Dwello nicht geantwortet hat») statt `handover_keys_invalid` am Feld. Der neue Test in `handover-form.test.ts` prüft nur «drei», «-1» und «2.5». |
| C-11 | Minor | `src/routes/handover/HandoverReadings.svelte:41` | `error={errors.keys}` ist neu, und kein Test prüft es. `handover-fields.dom.test.ts` rendert nur mit `errors: {}`, `handover-form.test.ts` prüft nur `handoverBody`. Ohne die Zeile bliebe jeder Test grün, und der Fehler stünde nicht am Feld. |

Geschlossen: C-1, C-3, C-4, C-5, C-9.

Keine Blocker oder Majors.

Geprüft:
- alle 26 Dateien aus `e5b74b9ba`;
- `keysBlank` in allen vier Sprachen Wort für Wort wie Fachreview 1521-2, Zeile 18, fr mit NBSP;
- der Toast in allen vier Sprachen Wort für Wort wie Fachreview 1521-2, Zeile 19;
- unbenutzte Keys in allen vier `messages/*.json` entfernt, je 2705 Keys;
- `language` in `HandoverStart`, im Service, in `handover-start.json` und im Vertragstest;
- die Legende «Raum · Teil» und die testid in kebab-case, ohne Nutzer in `tests/e2e`;
- Screenplay-Schichten unverändert;
- Merge `3350c60e4`:
  - `Payment.bankRef` aus `main` steht jetzt in `statement-parts.ts`, und `schema.ts` exportiert es wieder (keine Doppeldefinition);
  - beide Vertragstests sind in `api-contracts.pg.test.ts` erhalten;
  - die Blöcke in `messages/*.json` sind lückenlos aneinandergehängt (Komma nach `handover_pdf_language`), mit gleicher Anzahl Keys in allen vier Dateien;
  - die Imports in `app.ts` sind zusammengeführt.

## Nicht bestätigt

- Diese Prüfungen hat der Aufrufer gemeldet, ich habe sie nicht selbst ausgeführt: lint, check, `fitness --base origin/main`, Backend-Type-Check, das ganze vitest (5157), die Backend-pg-Tests für handover, api-contracts und tenant-documents (159), E2E chromium für das handover-Feature mit den axe- und Sprachzeilen (41), die Features tenant-documents, documents und contract-detail (117).
- Rotläufe: Laut Aufrufer waren rot `handover-fields.dom.test` (2), der Schlüssel-Test in `handover-form`, die Leerzeile im PDF und der pg-Test zu ON DELETE SET NULL. Beim Lesen ist plausibel, dass jeder davon ohne die Änderung fehlschlägt. Die neue Featurezeile «Übergebene Schlüssel: 3» war mit `type=number` schon grün. Sie hält das Verhalten nach dem Wechsel zum Textfeld fest, das Szenario ist neu auf dem Branch.
- Ob `handover_keys_invalid` und `handover_pdf_language` (neue Texte aus den Persona-Funden, nicht aus einem Fachreview) ein Fachreview brauchen: Sie enthalten keine neuen Fachbegriffe. Gelesen habe ich nur `docs/reviews/1521-fachreview-2.md`, dort stehen sie nicht.
- V-9 (Doppelpunkt im Französischen) ist nicht umgesetzt. Die Begründung des Aufrufers (der PDF-Testhelfer liest NBSP als Leerzeichen) habe ich nicht im Helfer nachgeprüft.
