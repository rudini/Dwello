# Backend (Elysia on Bun)

## Commands (in `backend/`)

```bash
bun run dev             # migrate the dev database, start with hot reload (dev:demo: demo data first)
bun run test            # unit + *.pg.test.ts with coverage floor, as in CI (test:pg: database tests only)
bun test src/__tests__/x.test.ts   # one file
bun run type-check
bun run db:migrate      # also db:reset (local dev database only), db:demo (idempotent)
bun run llm:eval        # KI hit rate on the allocability cases (LLM_* variables, migrated DATABASE_URL)
```

- `bun test` in `backend/` loads the preload `scripts/test-db.ts` (`bunfig.toml`), so no test writes into the dev database; from a subdirectory Bun skips it. One run at a time: each recreates `dwello_test` (`TEST_DATABASE_URL`); `llm:eval` on it counts as one (a run in between fails every case).
- `llm:eval` measures only `proposeAllocability` (the invoice prompts have no cases); run it before and after a change to that prompt and put the model and both scores into the pull request. Cloud session (the default model's run, #419): `LLM_BASE_URL=https://openrouter.ai/api/v1 LLM_MODEL=qwen/qwen3-vl-8b-instruct bun run llm:eval` (the proxy injects the key; `DATABASE_URL` e.g. `dwello_test` after `bun scripts/migrate.ts`). OpenRouter unreachable: skill `issue-work`.

## Layout

- `src/routes/*.ts`: HTTP only (validation, status codes); logic in `src/services/*.service.ts`.
- A refusal the UI shows: `CodedError` or `refusal()` (`src/services/coded-error.ts`) with a stable code and `params`; the frontend needs `backend_<code>` (`src/__tests__/backend-codes.test.ts` in the repo root).
- `src/db/schema.ts` (Drizzle; a domain's tables may have their own file in `src/db/`, #1705) and `migrations/` are kept in sync by hand; only the pg tests catch drift, in the columns they use.
- `migrations/`: plain SQL in file order (`src/db/migrate.ts`, `schema_migrations`); `0001` schema, `0002` master data. A schema or master data change is a new hand-written file (`0003_<what>.sql`, next free number on `origin/main` at the last merge before each push, renumbered there), with `schema.ts` and `docs/data-model.md`; no `db:generate`, no `db:push`. A migration on `main` is never changed (CI «Migrations unchanged»): a new one corrects it; if none can, stop and ask. Master data: add a row only where no row has its `name`; change or delete a seeded row only `WHERE` it still holds the seeded values.
- Demo data (`demo/demo-data.sql`, `src/db/demo-data.ts`) is never a migration; demo statements come from the real statement service.

## Tests

- `*.test.ts` pure service functions; `*.pg.test.ts` against `dwello_test`, app in-process, reuse the helpers in `src/__tests__/helpers/`; never mock the database. Each test creates its own data (`crypto.randomUUID()`) and removes it in `afterAll`.
- A filter or search test also creates a record that must not match.
- `setSystemTime` moves Bun's clock, not PostgreSQL's: pick a time of the real UTC day; today in SQL only via `sqlToday`.
- Own tables copy the column types of `schema.ts`, or use the migrated `dwello_test` (#1057).
- A date shown to the landlord is compared as the Swiss day, never `toISOString().slice(0, 10)`.
- Drizzle builders are thenable, not promises: `expect(….execute()).rejects`.
- External systems at the boundary: a local `Bun.serve` for the LLM provider and Resend, a local SMTP server for mail.

## Swiss domain rules

- **Today:** `swissToday()`, in SQL `sqlToday` (`src/services/today.ts`), never `toISOString()` of now or `current_date`: server and database run in UTC.
- **Allocable costs (OR 257a):** a non-allocable category (`categories.is_allowed_utility_cost`) makes its invoices non-allocable whatever form or LLM send; an allocable one can still be excluded.
- **Management fee:** 3 % customary, at most 10 % (#124); only with `management_fee_agreed`: the contract's percent, else the run's; the statement stores the rate (#89).
- **Prorating:** by days rented; heating by the profile's monthly shares (`prorating.service.ts`).
- **QR-bill (SIX):** QR reference (MOD10) only with a QR-IBAN (IID 30000–31999); debtor block only with name, postal code and town; IBAN MOD-97.

## Troubleshooting

- `bun run dev` refuses with «Migrationen, die es nicht mehr gibt» or «ohne diese Migrationen»: ask first, then `bun run db:reset` (it deletes the development database's data).
- Categorization fails: provider in `LLM_BASE_URL` (default local Ollama, `src/config/llm.ts`) down, `LLM_API_KEY` wrong, or `LLM_MODEL` missing (`docker exec dwello-ollama-dev ollama pull <model>`).
