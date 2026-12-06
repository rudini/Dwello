---
name: slice-review
description: How to run the reviewer subagents of a Dwello slice (code-reviewer, fach-reviewer, daten-pruefer, persona) - worktree, prompt, report path, triage. Load before starting any reviewer subagent (CLAUDE.md, Workflow steps 1, 4 to 7), or when the user says "slice-review", "review the slice" or "run the reviewers".
---

# Slice review

When, which reviewer, rounds: `CLAUDE.md`, Workflow 1, 4 to 7. How to run one:

## 1. Worktree

`code-reviewer`, `fach-reviewer`, `daten-pruefer` each get `git worktree add --detach <scratchpad>/review-<slice>-<reviewer> <commit>` of the reviewed local commit; personas only the app (`docs/design/tools/persona-stack.sh`). Reviewers run no tests. `node_modules` is denied: read a dependency via `node -e "import('<package>')…"`.

## 2. The prompt

Always the requirement (scenario, the issue's "Done means" or the request's words) and the report path in your scratchpad: `<slice>-review-<n>.md`, `<slice>-fachreview-<n>.md`, `<slice>-datenpruefung-<n>.md`, `<persona>-<slice>.md`; never in the repository. Plus:
- `code-reviewer`: worktree, range (`git diff <base> <commit>`), checks run on that commit and their result. First check its three most frequent gaps yourself (#852): scenario or `No scenario` per visible change, rows per new screen state, a `backend_<code>` per refusal shown.
- `fach-reviewer`: worktree, subject (`@wip` scenario, or diff and screens).
- `daten-pruefer`: worktree, change, records, app running.
- native read (`general-purpose`, fr/it/en, when an issue asks): the keys; returns changed keys only as `key | old | new`, placeholder or ICU-escape keys in a separate table to paste by hand; before the step-1 `fach-reviewer` closes, so legal-text changes join that round.
- `persona`: persona, a task on what changed (no code), app on :3300, building, failure or SQL as `docs/design/personas/README.md`, "Running a review", says.

**`fach-reviewer` before implementing:** commit the `@wip` scenario; ask for whole texts in round one. Texts it gives word for word in four languages: pin them in a test, no further review. Until it reports, behaviours it reads (rules, terms, texts) get failing tests only (no production code, no `messages/*.json`); fix its findings before the first turns green. Others (focus, layout) follow `tdd`. A finding awaiting a decision: tests after it.

**Feature review:** no persona for an issue-decided text a `fach-reviewer` read in four languages; an amount no persona shows stays with its tests. No Agent tool: hand-over (4), else a draft pull request, missing reviews under "Blocked on me".

Re-review: delta, open IDs, previous report. Never amend or rebase reviewed commits.

## 3. Triage

1. A changed help or error text is behaviour (test first). A translation wording fix a reviewer named and checked needs no test; any other fixed persona finding is closed by a test seen red. A persona reruns only for a new text or state its fix adds, only on those screens.
2. Persona "Beobachtungen": check on the base commit; caused or made more visible by the change (met in its task): a finding. A Minor stays in the report, even met by several personas; small, in the touched place, no decision of mine: fix it here.
3. A round is one run of one reviewer on one slice; feature-review Blocker/Major fixes are a new slice, Minor fixes go to the closing round (skill `pull-request`).
4. Open at the end only a Blocker/Major needing a product decision (contradicts the issue) or pre-existing (on the base commit, not made more visible or contradictory): "Blocked on me" and an issue, merge after the product owner answered or freed the merge. Minor: fix if trivial, else it stays. Breaking `tests/e2e/CLAUDE.md`, "Rules": Major.
5. One cause, one fix and test. Rejected findings with reasons: "Found". Then `git worktree remove <path>` (no `--force`).

Reviewer stopped without review: fix the cause, start once more. `worktree remove` refuses: `git -C <path> status`, remove only yours. Second failure: "Blocked on me".

## 4. Hand-over

Without the Agent tool, send the starter one message per reviewer: reviewer, requirement, worktree (as in 1), range (skill `pull-request`, step 2), checks, report path, round, open IDs. It answers with the report path; triage stays with you.

## 5. Reports in the pull request

One collected comment (skill `pull-request`): per report a `<details>` block, each finding with its status (fixed in `<commit>`, rejected: reason, Blocked on me: #n). Over about 60,000 characters (`wc -m`): one comment per reviewer (`## Reports: <reviewer>`), split by round if needed. Until then in the scratchpad; the checklist gets one item per round.

Done when the reports are ready, every Blocker/Major fixed, rejected or under "Blocked on me", and the worktrees removed.
