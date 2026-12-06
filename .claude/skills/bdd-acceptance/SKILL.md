---
name: bdd-acceptance
description: Write or change Dwello's Gherkin acceptance scenarios and their playwright-bdd steps in tests/e2e. Load before writing or changing a scenario (CLAUDE.md, Workflow 1), and when the user wants BDD tests, acceptance criteria or step files.
---

# BDD Acceptance Criteria

Gherkin that states business intent, with playwright-bdd steps in the Screenplay of `tests/e2e/` (`tests/e2e/CLAUDE.md`). Extend the setup in `playwright.config.ts`; never re-bootstrap it.

## Dwello setup

- OAuth only: the `page` fixture adds a real session cookie (`fixtures/session.ts`), the `besucher` actor none; no password login, storageState or role projects.
- One actor role, **Liegenschaftsverwalter**, no role tags; unauthenticated scenarios go into `authentication.feature`.
- Match visible German text exactly ("Neues Gebäude"); add missing `data-testid`s to the components.
- No mocks: seed through real endpoints. The one exception, a failing request: `tests/e2e/CLAUDE.md`, "Rules".
- Do not stop to confirm: terms from `UBIQUITOUS_LANGUAGE.md` (missing: `CLAUDE.md`, Design-Regeln); the task names the scenarios.

## Gherkin

- Steps name the actor (der Liegenschaftsverwalter) and say what, not how.
- `Background` only the minimum shared state; data preconditions are readable `Given` steps, not hooks or tags. `Scenario Outline` only for data-driven cases.
- Every exit from a page (link, button, guard, error redirect) gets one navigation scenario checking only the move («Dann ist der Liegenschaftsverwalter auf der Seite …»); terminal pages (confirmation, 404) none.

## Screen states (`CLAUDE.md`, Design-Regeln)

Rows in `tests/a11y/screens.json` (meaning in `stateMeanings`), `accessibility.feature`, `sprachen-bildschirme.feature` for every new screen or state, a `+server.ts` page (a refusal in a tab) too:
- One row per place (page, wizard step) and per variant with own controls; a change showing another variant keeps both; a multi-page list one row `paged`; the first state is `default`.
- No row for an error at an existing field like one the screen has, or a state the stack cannot produce ("No scenario"); the pull request names which.
- `tests/e2e/fixtures/screens.ts`: a variant whose cause would change a global record opens by address and query; a once-per-record state seeds one record per look.

## Running: details (`tests/e2e/CLAUDE.md`, "Run")

- A missing element fails after 10 s. `@wip` only via `test:e2e:wip`: when `bddgen` fails, bare `playwright test` runs stale `.features-gen` green.
- Without `LANG=C.UTF-8` Chromium names a non-ASCII download «download».
- Failing in one other browser only: `PLAYWRIGHT_BROWSERS_PATH=<scratchpad>/pw npx playwright install <browser>`, run that project with it. A change for a non-Chromium browser: `workflow_dispatch` of `ci.yml` on the branch before merging.
- The KI stand-in (`backend/scripts/llm-stub.ts`) answers only the new-category check; `E2E_DATABASE_URL` overrides the database; the empty instance serves axe states `empty`, `first-use`.
- Personas build into `/tmp/persona-app` (stand-in 2528), so E2E may run meanwhile, with a longer Bash timeout.
- Cloud: `.claude/hooks/session-start.sh` starts PostgreSQL and sets a Chromium shim or warns. No browser: check the warning and `ls -L "$PLAYWRIGHT_BROWSERS_PATH"/*/*/chrome*`, do not rerun; no database: rerun.

## Screenplay and rules: details (`tests/e2e/CLAUDE.md`)

- Actor: `attemptsTo`, `answer`, `sees` (polls), `remember`/`recall`. `Text.of` normalizes whitespace, is strict.
- Global records: `withSettingsLock`, fresh installation `withLock('installation')`; sign-in page without a local account: `seed.noLocalAccount()`.
- Failure states: `FailRequests.to` fails every call of that endpoint with those query values (one endpoint is "one request"); `noLonger` lifts all. Form action `?/upload` is key `/upload`, value `''`. Set it before the calls; an axe or language state (`tasks/accessibility.ts`) sets it on the open page, then `Navigate.reload`. A form action never runs: the page shows its error handling; a refusal an action builds from a failing backend call is "between server parts" ("No scenario").
- A refused PDF opens an app page (`pdfRefusal`, #734). A build-time value is checked by a persona build.
