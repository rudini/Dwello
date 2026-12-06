# Acceptance tests (Playwright + playwright-bdd)

Scenarios say what the Liegenschaftsverwalter wants (`docs/test-pyramid.md`). Writing one: skill `bdd-acceptance`.

## Run

```bash
bun run test:e2e -- --project=chromium --project=api   # routine; without --project all browsers, as on main
bunx bddgen && bunx playwright test --project=chromium -g "Szenarioname"   # one scenario; --project=api: @api only
bun run test:e2e:wip                               # the @wip scenarios (-- -g "…" for one); never a bare playwright run
```

On a fresh checkout run `bunx svelte-kit sync` once before a bare `bddgen` (`test:e2e` does it).

Locally run the affected feature files and the axe and language rows of their screens (`-g "Bildschirm ohne .* <screen> "`); CI runs the rest. Set `LANG=C.UTF-8`, give the run a Bash timeout and stop servers by port (`fuser -k 3100/tcp`), never `pkill -f`. While a run waits or builds, run neither `bun run i18n`, `check` nor `vitest` (they regenerate `src/lib/paraglide/`), and do not merge `main`.

The run starts its own stack against `dwello_e2e`, recreated from the migrations, and never touches the dev servers or `dwello` (only PostgreSQL on 5432 must run; 3101–3103 must be free): mail catcher, KI stand-in on 2527, backend 3101, production frontend build 3100; for `accessibility`, `sprachen-bildschirme` and `demo` also an empty instance (3102/3103) and the demo frontend (3104). Locally the build runs only when the frontend changed (`tools/e2e/build-if-changed.mjs`), and a frontend already on 3100 is reused: stop it after code changes. Only `console.error` of the backend shows. Before a long run, run one feature file. Another browser (a change for one starts `ci.yml` by `workflow_dispatch` before the merge), cloud and persona details: skill `bdd-acceptance`.

## Layers (Screenplay)

`eslint.config.js` enforces them, without exceptions. An actor (`verwalter`, `besucher`) performs activities and answers questions. Steps use tasks, questions, fixtures; tasks and questions use `screenplay/`, `targets/` (tasks other tasks, and may ask a question); Playwright is driven only in `screenplay/` and `targets/`; fixtures hand its fixtures on unchanged to an ability.

| Layer | Holds |
|---|---|
| `features/` | what, not how: no «klickt», «Button», «Feld» |
| `steps/` | call tasks, ask through the actor (`sees(q).toBe(…)`); reuse a step first (`grep -rn "Given(\|When(\|Then(" tests/e2e/steps`); a step checking one place names the page |
| `tasks/` | domain activities (`tasks/contract-form.ts`) |
| `questions/` | what the actor finds out, as values |
| `targets/` | named locators (`target('Mieterauswahl', …)`) |
| `screenplay/` | `Actor`, abilities `BrowseTheWeb`/`CallTheApi`, interactions, web questions, `MailsTo`, `FailRequests`; the only `fetch` |
| `fixtures/` | wiring: actors, `seed`, `names`, `driver`; preconditions only through the backend API |

A question answers the value itself (a text, an amount, a count), yes/no only for real states, never waits (`sees` retries); a missing target answers `null`, `false` or `0`. A task or question for both drivers uses `throughUiOrApi`; both answer in the same form; a rule the BFF holds is called through `CallTheApi.fetch`, not copied.

## No scenario

A state the E2E stack cannot produce gets a lower-layer test and `No scenario: <reason>` in the pull request:

- a failure only between server parts (a load function, the BFF calling the backend);
- the server's clock or time zone (a test with a set clock);
- the backend start or a CLI script;
- how the UI shows a refusal its own checks never send (DOM test with a contract body);
- the quality of a KI answer;
- a state of a global setting that would break parallel scenarios;
- a build-time value other than the E2E build's (`APP_VERSION`).

The fix of a red `main` whose failing scenario covers it unchanged says `No scenario:` and names that scenario.

## Rules

- **Feature files:** one per page or area; a new scenario goes into the file of the page where it starts; none is renamed or split for it (#703).
- **Specification:** a scenario without `@wip` on `main`, its Background, the feature header, and a step definition it uses (refactoring included) change only with `Spec change approved: #<n>`, also to reword, rename, delete or tag it `@wip` (#643, #1270; `tools/open-work/check-issues.mjs` reads the definition, not the tasks it calls). New scenarios, Examples rows and step definitions are free.
- **Isolation:** each scenario creates and removes its own data; `seed.names` adds 12 hex digits (#424). Never rely on other scenarios or demo data; enter periods and dates matching the seeded records, never a default moving with today; name a choice the app preselects.
- **Global records** (`configuration`, local accounts): take the lock (`fixtures/settings-lock.ts`) and restore in a `finally` (#657).
- **Negative checks** need a positive anchor first (else they pass on an error page) and name the shortest word every wrong variant contains.
- **Failure states:** the only mock: `FailRequests.to(path, query)` answers one endpoint with 500 at the browser boundary, never invented data, not in `@api`. Details: skill `bdd-acceptance`.
- **`@api`** for rules and calculations independent of the UI (`docs/test-pyramid.md`); workflows, navigation, forms stay UI-only; a new `@api` step needs both paths (`tasks/<area>-api.ts`).
- **Pages outside the app** (`+server.ts` HTML) set `body[data-hydrated]` themselves.
