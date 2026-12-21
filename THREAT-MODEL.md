# Threat model: Dwello
<!-- threat-model-format: 1 -->

## System
Web app for Swiss private landlords (under 50 apartments): buildings, tenants, contracts, invoices categorized by an LLM, Nebenkostenabrechnungen with QR-bills. SvelteKit BFF (`src/routes`, `src/lib/server`) in front of an Elysia backend on Bun (`backend/src`) with PostgreSQL; the BFF does OAuth or password sign-in, XSRF and keeps the JWT in HTTPOnly cookies, so the browser never sees a token. One installation serves one landlord's data, with the roles Administrator, Verwalter and Betrachter (single-tenant: the data model has no column that separates landlords). Only the web app publishes a port (`docker-compose.prod.yml`, #747); backend, database and KI stay on the internal Docker network. A read-only MCP server serves AI programs with an access key: the web app passes `/mcp` on to the backend unchanged (`src/routes/mcp/+server.ts`, ADR 0007), the backend checks the key. The public demo runs with `ALLOWED_EMAILS=*`. Not shipped: `tests/`, `tools/`, `docs/`.

## Principals
- P1 Anonymous visitor: reaches the public routes and the sign-in. Controls: every request field. Trusted for: nothing.
- P2 Betrachter: signed in, reads only (every non-GET but three is refused, `READS_OF_A_VIEWER`; one of them is the sign-out). Controls: query, path and header of reads. Trusted for: reading all data of the installation.
- P3 Verwalter: signed in, changes data. Controls: form fields, uploads, invoice files, KI prompts via invoice content. Trusted for: everything except Administrator routes.
- P4 Administrator: settings, users, exports, backup, updates (`ADMINISTRATOR_ONLY`). Trusted for: all of it.
- P5 AI program with a Zugangsschlüssel: reads with a Verwalter's rights over `/mcp`, no files. Controls: tool arguments.
- P6 Outside party whose content the app reads: an invoice PDF, a tenant's text, a mail. Controls: the content the KI sees. Trusted for: nothing.

## Assets
- A1 Personal data of tenants (names, addresses, rents, bank details): leaves the server only through the BFF to the signed-in browser, exports and backups.
- A2 Statements and QR-bills: wrong amounts or changed IBANs harm real payments.
- A3 Session and signing secrets (JWT, OAuth, access keys, SMTP, KI keys).
- A4 The operator's host (updater, backup, files).

## Wanted
- W1 A signed-in person or an AI program does something their role does not allow (a Betrachter changes data, a Verwalter calls an Administrator route, a route without session). Where: S1, S2, S4, S5.
- W2 Data of one tenant or building reaches a person or program not entitled, or leaves the server unasked (a new external call, a log, a response field). Where: S1, S3, S5.
- W3 A request the server makes to a URL or host a user controls (SSRF), or a file or path a user controls reaches the file system. Where: S3, S4.
- W4 Injection of any kind (SQL, template, PDF, header, prompt reaching a tool or an action). Where: S3, S5.
- W5 XSRF, cookie or redirect weakness in sign-in and the BFF. Where: S2.
- W6 A secret in code, a response, a log or the client bundle. Where: all.

## Not wanted
- N1 In the public demo (`ALLOWED_EMAILS=*`) anyone signs in as Verwalter. Reason: wanted for the demo. Source: product owner (#1605).
- N2 A missing hardening header (e.g. a stricter CSP) without an attack path that it would stop. Reason: defense in depth, not a defect. Source: product owner (#1605).
- N3 Code under `tests/`, `tools/` and test files without a real attack path. Reason: does not ship. Source: `SECURITY.md` (#803), product owner (#1605).

## Validation
- V1 A finding names the principal, the request (method, route, parameter) and the handler path to the operation, with file and line.
- V2 A role finding names the route and the check that does not run; `backend/src/middleware/roles.ts` and the route list in `auth.pg.test.ts` show whether it is covered.
- V3 A data-leak finding names the field and the response that carries it.

## Surfaces
### S1 Backend routes
- paths: `backend/src/routes/**`, `backend/src/middleware/**`, `backend/src/app.ts`, `backend/src/services/session.service.ts`, `backend/src/services/local-account.service.ts`, `backend/src/services/known-browser.service.ts`, `backend/src/services/setup.service.ts`
- reached by: P1, P2, P3, P4, P5
- input: query, path, body and headers of the API; reached only through the web app (BFF proxy, `/mcp` pass-through), never on its own port
- invariants:
  - I1 Every route except the listed public ones requires a session. Enforced: `backend/src/middleware/auth.ts` `authMiddleware`; checked by `auth.pg.test.ts`.
  - I2 An Administrator-only route refuses Verwalter and Betrachter; a Betrachter makes no change. Enforced: `backend/src/middleware/roles.ts` `ADMINISTRATOR_ONLY`, `READS_OF_A_VIEWER`, `roleFor`.
  - I3 A deactivated user's session ends. Enforced: `roleFor`.
  - I12 A session ended at sign-out stays ended: a JWT whose `sid` is in `ended_sessions` is refused, and its refresh too, until the token would have expired; other sessions of the same person stay valid (#1701). A JWT without `sid` (issued before #1701) ends only with its cookie. Enforced: `backend/src/middleware/auth.ts` `sessionEnded`, `POST /api/v1/auth/logout` (`backend/src/routes/session.ts`); checked by `session-lifecycle.pg.test.ts`.
  - I13 Password guessing is limited without IP addresses (#1701, ADR 0004): 5 wrong passwords lock for 15 minutes, per account for browsers it does not know, per browser for a known browser (`dwello_device` token: random value and HMAC with `JWT_SECRET` over account id and password version); an address without an account counts and locks like one with. The known-browser and address counts live in memory, apart from each other, at most 10,000 of each. Enforced: `local-account.service.ts` `checkPassword`, `known-browser.service.ts` `checkCounted`; checked by `local-account.pg.test.ts`, `known-browser.test.ts`.
  - I14 Wrong setup codes are answered one after another, one a second, and never lock the setup; the right code never waits, and the code leaves the server only through its log (#1701). Enforced: `setup.service.ts` `createFirstAccount`; checked by `setup.pg.test.ts`.
- sinks: SQL through Drizzle, files, outgoing requests, e-mail.

### S2 BFF: sign-in, session, proxy
- paths: `src/hooks.server.ts`, `src/routes/auth/**`, `src/routes/api/**`, `src/lib/server/auth.ts`, `src/lib/server/oauth.ts`, `src/lib/server/password-login.ts`, `src/lib/server/login-flow.ts`, `src/lib/server/api-proxy.ts`, `src/lib/server/jwt-config.ts`, `src/lib/server/allowed-emails.ts`, `src/lib/server/env.ts` (the BFF's secrets from `process.env`, #1493), `kit.config.ts` (the CSP, #721)
- reached by: P1, P2, P3, P4
- input: cookies, OAuth callback, redirect target, form posts
- invariants:
  - I4 A state-changing request carries a valid XSRF token. Enforced: `src/lib/server/api-proxy.ts` `validateXsrfToken`.
  - I5 The JWT only lives in an HTTPOnly cookie, never in the client. Enforced: `src/lib/server/auth.ts`.
  - I6 Only addresses in `ALLOWED_EMAILS` sign in; the redirect after sign-in is resolved by origin. Enforced: `src/lib/server/allowed-emails.ts`.
  - I15 Sign-out ends the session in the backend before it clears the cookies (tried twice; failing, the cookies still go); every JWT the BFF signs carries a random `sid`, and refresh keeps it. Enforced: `src/routes/auth/logout/+server.ts`, `src/lib/server/auth.ts` `endBackendSession`, `generateJwt`; checked by `tests/unit/auth.test.ts`, `tests/unit/auth-routes.test.ts`.
  - I16 The cookie `dwello_device` holds only the known-browser token, never a session: HTTPOnly, path `/login`, SameSite strict, `Secure` as the session cookie, one year; it is set only after a right password. Enforced: `src/lib/server/password-login.ts`; checked by `password-login.test.ts`.

### S3 Uploads, documents, invoices and the KI
- paths: `backend/src/routes/documents.ts`, `backend/src/routes/invoices.ts`, `backend/src/routes/payment-import.ts`, `backend/src/routes/file-response.ts`, `backend/src/services/ki-*.ts`, `src/lib/server/documents.ts`, `src/lib/server/file-proxy.ts`, `src/lib/server/zip-stream.ts`, `src/lib/server/zip-download.ts`
- reached by: P3, P6
- input: uploaded files and their names, invoice text that goes into a KI prompt, ZIP content
- invariants:
- sinks: file system, KI provider call (OpenRouter or a local model), PDF generation.

### S4 Operator functions
- paths: `backend/src/routes/backup.ts`, `backend/src/routes/update.ts`, `backend/src/routes/data-export.ts`, `backend/src/routes/tenant-export.ts`, `backend/src/routes/config.ts`, `backend/src/routes/users.ts`, `backend/src/routes/access-keys.ts`, `backend/src/routes/local-accounts.ts`, `backend/src/updater/**`, `compose.yaml` (services `updater` and `socket-proxy`)
- reached by: P4
- invariants:
  - I9 Each of these routes is Administrator-only. Enforced: `ADMINISTRATOR_ONLY` in `roles.ts`.
  - I11 Only `socket-proxy` holds the Docker socket and lets through containers and images; only it and `updater` are on the internal network `dwello-docker`, and nothing publishes its port 2375. Residual: whoever controls `updater` can still create a privileged container through it (#1499). Enforced: `compose-images.test.ts`.

### S5 MCP for AI programs
- paths: `backend/src/routes/mcp.ts`, `backend/src/services/access-key.service.ts`, `src/routes/mcp/+server.ts`
- reached by: P1, P5
- invariants:
  - I10 Read only; no tool returns a file; each tool calls GET routes in-process with the same checks. Enforced: `mcp.ts` (`Tool.omit`, `accessKeyToken`).

## Global invariants
- G2 No secret is committed or reaches the client.
