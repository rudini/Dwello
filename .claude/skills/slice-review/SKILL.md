---
name: slice-review
description: How to run the reviewer subagents of a Dwello pull request (code-reviewer, fach-reviewer, daten-pruefer, security-reviewer, persona) - which by risk, worktree, prompt, report, triage. Load before starting any reviewer subagent (CLAUDE.md, Workflow steps 1, 4 to 7), or when the user says "slice-review", "review the slice" or "run the reviewers".
---

# Review by risk

When and rounds: `CLAUDE.md`, Workflow 1, 4 to 7 (#1495). One review per pull request, not per slice; one follow-up round at most; no closing round.

| Change | Review | Model |
| --- | --- | --- |
| Ordinary code, UI details, refactoring | 1 `code-reviewer` on the whole pull request | Sonnet |
| Domain rules, terms, legal texts, KI prompt | plus `fach-reviewer` (before implementing, Workflow 1) | Opus |
| Amounts, statements, PDFs, QR-bills | plus `daten-pruefer` | Sonnet, effort high |
| Sign-in, roles, an endpoint (`backend/src/routes`), an input or upload, the KI prompt, what data leaves the server (cookies, XSRF, JWT, files, `src/lib/server`) | plus `security-reviewer` (#1605) | Opus |
| New screen or larger UI flow | plus 1 to 2 matching personas, once per feature | Sonnet |
| Only tests, docs, texts a `fach-reviewer` report gives word for word | none | – |

The collected round of all personas runs per week or release, not in a pull request. How to run one reviewer:

## 1. Worktree

`code-reviewer`, `fach-reviewer`, `daten-pruefer`, `security-reviewer` each get `git worktree add --detach <scratchpad>/review-<topic>-<reviewer> <commit>` of the reviewed local commit; personas only the app (`docs/design/tools/persona-stack.sh`). Reviewers run no tests. `node_modules` is denied: read a dependency via `node -e "import('<package>')…"`.

## 2. The prompt

Always the requirement (scenario, the issue's "Done means" or the request's words). The reviewer hands its report back as its answer; you save it in your scratchpad as `<topic>-review-<n>.md`, `<topic>-fachreview-<n>.md`, `<topic>-datenpruefung-<n>.md` or `<persona>-<topic>.md`, never in the repository (#1607). Plus:
- `code-reviewer`: worktree, range of the whole pull request (`git diff origin/main...<commit>`; follow-up: the delta), checks run on that commit and their result. First check its three most frequent gaps yourself (#852): scenario or `No scenario` per visible change, rows per new screen state, a `backend_<code>` per refusal shown.
- `fach-reviewer`: worktree, subject (`@wip` scenario, or diff and screens).
- `daten-pruefer`: worktree, change, records, app running.
- `security-reviewer` (Cloudflare's security-audit skill, pinned in `tools/security-review/security-review.sh`): you build the packet first, `tools/security-review/security-review.sh packet <worktree> <out-dir>` (exit 10: nothing to review, no run); give it worktree, packet path and requirement, no report path. It has no shell and no write: its whole reply is one JSON object; save it as `<out-dir>/review-output.txt` and run `security-review.sh gate <worktree> <out-dir>`; the pull request gets `<out-dir>/review-comment.md`, the short form (title, severity, place); the full report `review-report-full.md` stays in the scratchpad (#1705). Gate exit 1 (critical, or high with confidence medium or more) is a Blocker/Major, 4 (packet did not hold every changed line) a Major to split or re-run, 2 («review did not run», empty or broken reply): run it once more, never read it as «no findings». Medium and low findings are Minor. `THREAT-MODEL.md` is read from `origin/main`.
- native read (`general-purpose`, fr/it/en, when an issue asks): the keys; returns changed keys only as `key | old | new`, placeholder or ICU-escape keys in a separate table to paste by hand; before the step-1 `fach-reviewer` closes, so legal-text changes join that round.
- `persona`: persona, a task on what changed (no code), app on :3300, building, failure or SQL as `docs/design/personas/README.md`, "Running a review", says.

**`fach-reviewer` before implementing:** commit the `@wip` scenario; ask for whole texts in round one. Texts it gives word for word in four languages: pin them in a test, no further review. Until it reports, behaviours it reads (rules, terms, texts) get failing tests only (no production code, no `messages/*.json`); fix its findings before the first turns green. Others (focus, layout) follow `dwello-tdd`. A finding awaiting a decision: tests after it.

**Feature review:** start it with the `code-reviewer`, on the same commit. Personas: pick 1 to 2 whose profile meets the new screen or flow (`docs/design/personas/README.md`); none for UI details. No persona for an issue-decided text a `fach-reviewer` read in four languages; an amount no persona shows stays with its tests. No Agent tool: hand-over (4), else a draft pull request, missing reviews under "Blocked on me".

Follow-up round: delta, open IDs, previous report. Never amend or rebase reviewed commits.

## 3. Triage

1. A changed help or error text is behaviour (test first). A translation wording fix a reviewer named and checked needs no test; any other fixed persona finding is closed by a test seen red. A persona's follow-up runs only for a new text or state its fix adds, only on those screens.
2. Persona "Beobachtungen": check on the base commit; caused or made more visible by the change (met in its task): a finding. A Minor, even met by several personas: small, in the touched place, no decision of mine: fix it here; else an issue (4).
3. A round is one run of one reviewer on the pull request; merge `origin/main` before the first. Blocker/Major fixes go into the one follow-up round of the reviewer that found them; Minor fixes get no round. App code changed after the `code-reviewer`'s review (a merge conflict resolved, `git show --remerge-diff <merge>`; a CI fix) joins its follow-up round while one is open, else the reports comment names it with its commit. After the follow-up nothing is reviewed again.
4. Open at the end only a Blocker/Major needing a product decision (contradicts the issue) or pre-existing (on the base commit, not made more visible or contradictory): "Blocked on me" and an issue, merge after the product owner answered or freed the merge. Any other confirmed finding, Minor and the outside review's Low included: fixed, or an issue (#1607). Breaking `tests/e2e/CLAUDE.md`, "Rules": Major.
5. One cause, one fix and test. Rejected findings with reasons: "Found". Then `git worktree remove <path>` (no `--force`).

Reviewer stopped without review: fix the cause, start once more. `worktree remove` refuses: `git -C <path> status`, remove only yours. Second failure: "Blocked on me".

## 4. Hand-over

Without the Agent tool, send the starter one message per reviewer: reviewer, requirement, worktree (as in 1), range (as in 2), checks, round, open IDs. It answers with the report, which you save (as in 2); triage stays with you.

## 5. Reports in the pull request

One collected comment (skill `pull-request`): per reviewer a section `## Reports: <reviewer> (round <n>, <commit>)`, per report a `<details>` block, then a line `Status: <IDs> <status>; …` with each finding's status: `fixed in <commit>`, `rejected: <reason>` (not confirmed) or `#<issue>` (Blocked on me included); IDs as `C-1, C-2` or `V-2 to V-6`. The `security-reviewer`'s section is `## Reports: security-reviewer (round <n>, <commit>)` with `review-comment.md`. The outside review's findings count `G-1`, `G-2` … over its reviews, triaged in such a line too. Over about 60,000 characters (`wc -m`): one comment per reviewer, split by round if needed. Until then in the scratchpad; the checklist gets one item per round.

**Check (#1598, #1607):** CI («Open work», «Gate check (main)», `tools/open-work/check-issues.mjs`, which lists the files) fails when a finding has no such status, and when the pull request changes what a `fach-reviewer` (added or changed keys in `messages/*.json`, `UBIQUITOUS_LANGUAGE.md`, KI prompt, legal pages), `daten-pruefer` (amount logic, statement pages) or `security-reviewer` (`backend/src/routes`, `backend/src/middleware`, `backend/src/services/ki-*.ts`, `access-key.service.ts`, `backend/src/updater`, `src/lib/server`, `src/hooks.server.ts`, `src/routes/auth`, `src/routes/api`, `src/routes/mcp`, form actions (`src/routes/**/+page.server.ts`), endpoints (`src/routes/**/+server.ts`), KI prompt files; #1612) reviews and no comment of its author holds `## Reports: <reviewer>`. Where the table above needs none (a button label only, texts a named `fach-reviewer` report gives word for word): `No fach-reviewer: <reason>`, `No daten-pruefer: <reason>` or `No security-reviewer: <reason>` in the pull request text; the reviewer report lists it for the product owner.

Done when the reports are ready, every Blocker/Major fixed, rejected or under "Blocked on me", and the worktrees removed.
