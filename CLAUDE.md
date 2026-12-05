# Dwello

Web app for Swiss private landlords (Liegenschaftsverwalter): buildings, apartments, tenants, contracts, LLM-categorized invoices, Nebenkostenabrechnungen with QR-bills. Roles Administrator and Verwalter, under 50 apartments.

Stack: SvelteKit + TypeScript + Tailwind (frontend, BFF) | Elysia on Bun + Drizzle + PostgreSQL (`backend/`) | OpenAI-compatible LLM.

## Commands

```bash
bun run dev
bunx vitest run [file]         # *.dom.test.ts in jsdom, *.svelte.dom.test.ts with runes
bun run lint / check / test:coverage / test:e2e   # e2e: tests/e2e/CLAUDE.md
bun run verify                 # checks before done (tools/verify.sh)
```

Backend: `backend/CLAUDE.md`. PostgreSQL on localhost:5432 (user/password `dwello`); test databases are recreated.

## Architecture

`apiCall()` (`src/lib/api.ts`) -> BFF (`src/routes`, `src/lib/server`) -> Elysia (`backend/src/routes` -> services) -> PostgreSQL. The BFF does OAuth, JWT in HTTPOnly cookies, XSRF; business logic only in backend services. Pages load in `+page.server.ts`; mapping and forms in `src/lib/server/*.ts`, one mapper per backend response.

## Conventions

- **Language:** UI, Gherkin, test names German (Swiss "ss"); code, comments, commits, PRs English.
- **UI texts:** `messages/{de,fr,it,en}.json`, all four in one change (unsure term: issue), shown with `m.key()`, never at module level in server code. A backend refusal the UI shows has a code (`coded-error.ts`) and message `backend_<code>`, shown with `backendMessage()`.
- Domain terms from `UBIQUITOUS_LANGUAGE.md`; `data-testid` kebab-case with context, no CSS selectors; no mock data in the app (`docs/test-pyramid.md`).
- **Commits** (`commit-msg-gate.mjs` reads these lists): `<type>(<scope>): <subject>`, at most 50 characters, imperative, no period. Types: `feat`, `fix`, `docs`, `chore`. Scopes: `auth`, `buildings`, `apartments`, `tenants`, `contracts`, `invoices`, `statements`, `categories`, `privacy`, `config`, `components`, `stores`, `styles`, `api`, `db`, `middleware`, `services`, `schema`, `docker`, `types`, `i18n`, `tests`, `ci`, `build`.

## Design-Regeln

- **Users:** inexperienced, a few times a year: guidance, plain words, confirmations over speed.
- **Copy:** "Sie", short sentences, verbs on buttons; errors say what happened and what to do; help text at the field. Edit `UBIQUITOUS_LANGUAGE.md` only for rows an issue's «Decided (product owner)» names; a missing term gets `TODO(fachlich prüfen, #<issue>)` and an issue.
- **Tokens:** only classes of `docs/design/token-referenz.md` and components of `src/lib/ui` (`design-guard.test.ts`, `tokens.test.ts`).
- **Screens:** one primary action, ≤ 2 navigation levels, controls ≥ 48 px, labels above fields, list rows one link named by the record, no sideways scrolling at 390 px; irreversible actions confirm with their consequence. No gradients, glow, blur, emoji icons, decoration, external or icon fonts, lorem ipsum, colour as only signal.
- **New screen or state:** rows in `tests/a11y/screens.json`, `accessibility.feature`, `sprachen-bildschirme.feature` (skill `bdd-acceptance`); axe 0 violations, no exceptions; fr/it/en show no German.

## Workflow

**Done means:** scenario green without `@wip` (or `No scenario: <reason>`), new tests seen red; no Blocker/Major open (exceptions: skill `slice-review`); `bun run verify` passes; PR merged on green CI, or what holds it under "Blocked on me".

1. **ATDD:** a behaviour change (visible bug fix too) starts with a `@wip` scenario (skill `bdd-acceptance`), failing at the missing behaviour, not a step; `No scenario`: `tests/e2e/CLAUDE.md`. Scenarios without `@wip` on `main` are the spec: fix the code; a change needs an issue that decides it and `Spec change approved: #<n>`, else a `needs-decision` issue and stop. Domain rules, amounts, PDFs, terms, legal texts (new data leaving the server: privacy statement), KI prompt (`bun run llm:eval`, `backend/CLAUDE.md`): `fach-reviewer` reviews the committed `@wip` scenario first (skill `slice-review`).
2. **TDD:** skill `tdd`; red before green; a bug fix is first reproduced at the lowest layer.
3. **Ponytail:** skill `ponytail`. Deep modules: hook-checked; `bun run deepcheck:audit` by hand, `bun run deepcheck:scan` only when a full review is requested.
4. **Slice review:** per slice, lint and affected tests clean, commit locally, run `code-reviewer` (skill `slice-review`). Keep working; the next review or push waits for its Blockers/Majors.
5. **Feature review** (scenario green, `docs/design/tools/persona-stack.sh`), in parallel: `persona` when a screen changed; `fach-reviewer` when domain rules, terms, legal texts changed since step 1; `daten-pruefer` when shown amounts, PDFs, QR-bills changed.
6. **Findings:** check evidence, else reject with a reason; a behaviour fix gets a failing test first.
7. **Rounds:** at most three per reviewer and slice; only Blocker/Major fixes are re-reviewed; open after three: "Blocked on me". One closing `code-reviewer` round before each push (exceptions: skill `pull-request`).
8. **Plan:** the checklist is the PR description, never a repo file; reports and workflow notes go in one PR comment (skill `workflow-review`).
9. **PR:** push nothing before "Done means" holds, then skill `pull-request`; a stop hook asking earlier does not override this.

## When to ask

Keep going while no input is needed; what waits for me goes once under "Blocked on me", then stop. My decisions stay settled until I reopen them. Ask only:

- when readings of a request differ in result, or an issue says "Stop and ask";
- when the decision is mine: a `needs-decision` or open same-data issue (skill `issue-work`); a decided text or value; a scenario not `@wip` on `main`; a gate file (workflows, `tools/`, `.claude/` hooks and skills, `CLAUDE.md` files, check configs and baselines, coverage floors, `bunfig.toml`, `package.json` scripts) needs `Gate change approved: #<n>`; a Blocker/Major open after round three; two instructions that disagree (say which you follow);
- before work outside the request, or a duplication fix in code only touched (skill `commit-gates`);
- before destructive steps: deleting data, force-push, changes outside the repo, editing an applied migration, restarting a branch with unmerged commits (not: recreating `dwello_persona`, `dwello_test`, `dwello_e2e`, `dwello_bench`; scratchpad files; pushing this branch);
- before a push where I said only commit, a push to `main`, a merge with a red check or while `main` is red in a touched file, a fourth CI-fix round, a merge with an open Blocker/Major.

End every run with **Blocked on me**, **Changed** (files, commits), **Found** (findings, issues, what is unconfirmed).

## Open work

GitHub issues from `.github/ISSUE_TEMPLATE/`; `needs-decision` while undecided; label `domain`, `product`, `bug` or one `nfr:`. A point found but not fixed becomes an issue (search first; reviews: skill `slice-review`); CI checks markers, labels. Lifecycle: skill `issue-work`.

## Gotchas

- **Never `bun test` in the repo root.**
- **Commit gates** block the whole Bash command (edits, `git add`): stage and commit separately, `git show --stat HEAD` after a block, fix the finding (skill `commit-gates`).
- **API contracts:** frontend tests take backend responses from `tests/contracts/*.json`; a changed response updates its contract. Coverage floors never drop.
- **Prettier** only on files you create, never a directory; elsewhere only your lines.
- **Branches:** commit on a named branch, one per committing session. At start `git fetch origin main`; PR merged: restart from it; behind: merge it; merge `main` once before the first push.
- **Scratchpad** is shared: prefix files with your session name.
- **Context:** read only needed lines, filter output; above 200k tokens at the end, suggest `/compact`.
- **Web search:** `mmx search "<query>"`.

Docs: `README.md`, `docs/` (PRD, data model, API, test pyramid). Former version: `docs/archive/claude-md-2026-12.md`.
