# Slice-Review #1518 Mietzinsdepot, Runde 1 (`dfdf5a5..1b9aca3`)

| ID | Schwere | Ort | Befund |
|---|---|---|---|
| C-1 | Major | src/lib/contract-form/ContractDeposit.svelte:90-103 | Die Prüfungen des Dialogs (Betrag fehlt oder ungültig, Tag fehlt bei «Freigabe beantragt» / «Freigegeben», Fokus auf das erste fehlerhafte Feld) haben auf keiner Ebene einen Test |
| C-2 | Major | backend/src/services/data-export.service.ts, tenant-export.service.ts:82, tenant-anonymise.service.ts:46-48 | Datenexport, Mieterexport und «Mieter anonymisieren» verhalten sich für den Benutzer sichtbar neu, haben aber kein Szenario und kein `No scenario: <Grund>` |
| C-3 | Minor | tests/contracts/contract.json:29; backend/src/__tests__/api-contracts.pg.test.ts:43, :660 | Der neue Schlüssel `deposit` im Vertrag wird nie gegen die echte API geprüft: Die Testmiete hat kein Mietzinsdepot, und `drift` überspringt `null` (Zeile 43). Zeile 70 verlangt dafür ausdrücklich ausgefüllte optionale Felder |
| C-4 | Minor | src/lib/server/deposit.ts:22-44 | Die BFF-Zuordnung hat keinen Unit-Test: leere Felder werden zu `null`, eine Ablehnung ohne Code fällt auf `contracts_save_failed` zurück, ein Fehler beim Entfernen ergibt `depositRemoveError`. Nur der Normalfall und die Ablehnung mit Code laufen über E2E |

## C-1 (Major)

**Warum falsch.** `check()` ist neues Verhalten, das der Benutzer sieht. Es zeigt die vom Fachreview vorgegebenen Texte `contracts_deposit_error_amount`, `_error_requested_on` und `_error_released_on` am Feld und setzt den Fokus dorthin. Ohne diese Prüfung schickt der Dialog einen leeren oder ungültigen Betrag. Das Backend antwortet dann mit 422 (`depositSchema`-Pattern), und das BFF zeigt nur den allgemeinen Text `contracts_save_failed` statt «Geben Sie den Betrag … ein». Das widerspricht «errors say what happened and what to do».

Kein Test zeigt das Verhalten:
- `src/__tests__/deposit.test.ts` prüft nur `exceededDepositLimit`.
- Kein DOM-Test bindet `ContractDeposit` ein (`grep -rli deposit src/__tests__` findet nur `deposit.test.ts`).
- Kein Szenario sendet den Dialog ohne Betrag oder ohne Tag ab.
- Die a11y-Zeile `deposit-dialog` öffnet den Dialog nur und wählt «Freigegeben».

Die gleichartigen Prüfungen des Ende-Dialogs (`checkEndDate`, +page.svelte:93) haben eigene Zustände und Szenarien (`end-dialog-error`, `end-dialog-kind-error`).

**So zeigt man, dass es fehlschlägt.** `check()` durch `return true` ersetzen: vitest, die pg-Tests und alle 7 neuen Szenarien bleiben grün. Abhilfe: ein `*.svelte.dom.test.ts`, der Betrag und Tag leer absendet, den Text am Feld und den Fokus prüft und zeigt, dass nichts gesendet wird. Oder ein Szenario dazu.

## C-2 (Major)

**Warum falsch.** Laut «Done means» des Issues enthalten Datenexport und Mieterexport das Mietzinsdepot. Nach CLAUDE.md Workflow 1 und der Pflichtprüfung «A behavior change … has a scenario» braucht jede Verhaltensänderung, die der Benutzer sieht, ein Szenario ohne `@wip` oder ein `No scenario: <Grund>`. Die neuen Szenarien stehen nur in `contract-detail.feature` und decken die Detailseite ab.

Was der Benutzer in den Exporten sieht, ist nur in `*.pg.test.ts` geprüft:
- die sechs Spalten in `tabellen/mietverträge.csv`;
- `deposit` im JSON des Mieterexports;
- das Leeren von Bank und Nummer beim Anonymisieren. Das sieht der Benutzer danach auch auf der Vertragsseite: Bank und Nummer fehlen.

Die Schritte dafür gibt es schon:
- `datenexport.feature:53`: «führt die Tabelle "…" des Exports … mit "…" in der Spalte "…"»;
- `tenants.feature:81`: «Daten eines Mieters exportieren».

**So zeigt man, dass es fehlschlägt.** Die Zuweisung `depositAmount: deposit?.amount` in `data-export.service.ts` (Zeile mit `contractRows.map`) oder `deposit: await depositOf(contract.id)` in `tenant-export.service.ts:82` entfernen. Kein Szenario wird rot, nur die pg-Tests. Abhilfe: je eine Zeile in den vorhandenen Export-Szenarien. Oder im Pull Request ein begründetes `No scenario:`, wenn die pg-Tests nach `tests/e2e/CLAUDE.md`, «No scenario», genügen.

## Nicht bestätigt

- Die Prüfungen des Aufrufers: lint, check, fitness, backend type-check, `vitest --changed` (836) samt deposit/backend-codes/design-guard/tokens, die Backend-pg-Tests (317), E2E `contract-detail.feature` (87), die axe- und Sprachzeilen `deposit-dialog`/`deposit-recorded`/`deposit-remove-dialog`, Prettier. Alles «vom Aufrufer gemeldet».
- Dass jedes neue Szenario bei seinem eigenen Verhalten rot war: Nach dem Lesen würde jedes ohne die Änderung fehlschlagen (Grenze `>` statt `>=`, Grundlage brutto statt netto, Code `DEPOSIT_DATE_BEFORE_PAID_IN`, Entfernen). Die Läufe selbst sind «vom Aufrufer gemeldet».
- Ob die Glossarzeilen «Mietzinsdepot» und «Stand des Mietzinsdepots» im «Decided (product owner)» von #1518 genannt sind: Das Issue liegt nicht im Worktree. Die Spalte «Code» weicht bewusst vom Fachreview ab (`contract_deposits` Tabelle statt `rental_contracts.deposit_*`), passend zum Design.
- Ob die Abdeckungsuntergrenze mit dem ungetesteten `src/lib/server/deposit.ts` und `ContractDeposit.svelte` hält: `test:coverage` nicht gelaufen.

Geprüft: Migration 0048 und Schema; PUT/DELETE samt Validierung, 404 und codierter Ablehnung; GET liefert `deposit`; das Verschieben nach export-labels.ts (diff: reiner Umzug plus 6 Spalten und 3 Wörter); Anonymisieren in der Transaktion; alle 36 Texte in de/fr/it/en wörtlich wie im Fachreview (`{limit}` mit `formatCurrency` samt «CHF»); Tokens, Komponenten aus `src/lib/ui`, sekundäre Buttons; `data-testid`; Screenplay-Schichten (Steps nur über Tasks und Questions, Questions liefern Texte, Negativprüfungen nach einem positiven Anker); `screens.json`, `accessibility.feature`, `sprachen-bildschirme.feature`; API-Spezifikation und Datenmodell. Ponytail: schlank, nichts zu kürzen.
