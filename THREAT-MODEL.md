# Threat model: Dwello
<!-- threat-model-format: 1 -->

DRAFT by an agent (#1605). An owner has not read it yet: the entries marked `(assumed)` and the sections Wanted, Not wanted and Validation are the product owner's to correct. Until then the security reviewer's findings are guidance, not a verdict.

## System
Web app for Swiss private landlords (under 50 apartments): buildings, tenants, contracts, invoices categorized by an LLM, Nebenkostenabrechnungen with QR-bills. SvelteKit BFF (`src/routes`, `src/lib/server`) in front of an Elysia backend on Bun (`backend/src`) with PostgreSQL; the BFF does OAuth or password sign-in, XSRF and keeps the JWT in HTTPOnly cookies, so the browser never sees a token. One installation serves one landlord's data, with the roles Administrator, Verwalter and Betrachter (single-tenant, assumed). A read-only MCP server (`/mcp`) serves AI programs with an access key. The public demo runs with `ALLOWED_EMAILS=*`. Not shipped: `tests/`, `tools/`, `docs/`.

## Principals
- P1 Anonymous visitor: reaches the public routes and the sign-in. Controls: every request field. Trusted for: nothing.
- P2 Betrachter: signed in, reads only (every non-GET but two is refused, `READS_OF_A_VIEWER`). Controls: query, path and header of reads. Trusted for: reading all data of the installation.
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
- W1 A signed-in person or an AI program does something their role does not allow (a Betrachter changes data, a Verwalter calls an Administrator route, a route without session). Where: S1, S2.
- W2 Data of one tenant or building reaches a person or program not entitled, or leaves the server unasked (a new external call, a log, a response field). Where: S1, S3, S5.
- W3 A request the server makes to a URL or host a user controls (SSRF), or a file or path a user controls reaches the file system. Where: S3, S4.
- W4 Injection of any kind (SQL, template, PDF, header, prompt reaching a tool or an action). Where: S3, S5.
- W5 XSRF, cookie or redirect weakness in sign-in and the BFF. Where: S2.
- W6 A secret in code, a response, a log or the client bundle. Where: all.

## Not wanted
(assumed: none stated by an owner yet)

## Validation
- V1 A finding names the principal, the request (method, route, parameter) and the handler path to the operation, with file and line.
- V2 A role finding names the route and the check that does not run; `backend/src/middleware/roles.ts` and the route list in `api-contracts` and `auth.pg.test.ts` show whether it is covered. (assumed)
- V3 A data-leak finding names the field and the response that carries it.

## Surfaces
### S1 Backend routes
- paths: `backend/src/routes/**`, `backend/src/app.ts`
- reached by: P2, P3, P4, P5
- input: query, path, body and headers of the API; reached through the BFF proxy or directly on the backend port (assumed: not exposed)
- invariants:
  - I1 Every route except the listed public ones requires a session. Enforced: `backend/src/middleware/auth.ts` `authMiddleware`; checked by `auth.pg.test.ts`.
  - I2 An Administrator-only route refuses Verwalter and Betrachter; a Betrachter makes no change. Enforced: `backend/src/middleware/roles.ts` `ADMINISTRATOR_ONLY`, `READS_OF_A_VIEWER`, `roleFor`.
  - I3 A deactivated user's session ends. Enforced: `roleFor`.
- sinks: SQL through Drizzle, files, outgoing requests, e-mail.

### S2 BFF: sign-in, session, proxy
- paths: `src/hooks.server.ts`, `src/routes/auth/**`, `src/routes/api/**`, `src/lib/server/{auth,oauth,password-login,login-flow,api-proxy,jwt-config,allowed-emails}.ts`
- reached by: P1, P2, P3, P4
- input: cookies, OAuth callback, redirect target, form posts
- invariants:
  - I4 A state-changing request carries a valid XSRF token. Enforced: `src/lib/server/api-proxy.ts` `validateXsrfToken`.
  - I5 The JWT only lives in an HTTPOnly cookie, never in the client. Enforced: `src/lib/server/auth.ts`.
  - I6 Only addresses in `ALLOWED_EMAILS` sign in; the redirect after sign-in is resolved by origin. Enforced: `src/lib/server/allowed-emails.ts`.

### S3 Uploads, documents, invoices and the KI
- paths: `backend/src/routes/{documents,invoices,payment-import,file-response}.ts`, `backend/src/services/ki-*.ts`, `src/lib/server/{documents,file-proxy,zip-stream,zip-download}.ts`
- reached by: P3, P6
- input: uploaded files and their names, invoice text that goes into a KI prompt, ZIP content
- invariants:
  - I7 A file name or path from a user never selects a path outside the document store. (assumed)
  - I8 The KI sees only the data of the invoice it categorizes; its answer is data, never an action. (assumed)
- sinks: file system, KI provider call (OpenRouter or a local model), PDF generation.

### S4 Operator functions
- paths: `backend/src/routes/{backup,update,data-export,tenant-export,config,users,access-keys,local-accounts}.ts`, `backend/src/updater/**`
- reached by: P4
- invariants:
  - I9 Each of these routes is Administrator-only. Enforced: `ADMINISTRATOR_ONLY` in `roles.ts`.

### S5 MCP for AI programs
- paths: `backend/src/routes/mcp.ts`, `backend/src/services/access-key.service.ts`
- reached by: P5
- invariants:
  - I10 Read only; no tool returns a file; each tool calls GET routes in-process with the same checks. Enforced: `mcp.ts` (`Tool.omit`, `accessKeyToken`).

## Global invariants
- G1 No data of tenants is sent to a host the privacy statement does not name. (assumed)
- G2 No secret is committed or reaches the client.
