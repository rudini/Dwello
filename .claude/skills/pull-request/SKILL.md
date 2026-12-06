---
name: pull-request
description: Push, open, drive to green and merge the pull request of a finished Dwello task (CLAUDE.md, Workflow 9). Load when a task is done, before its first push, and on every later push, CI result or merge conflict of its pull request.
---

# Pull request

Push once "Done means" holds; a session without subagents may push a draft (skill `slice-review`, 2), merged after the missing reviews. Only the session holding the product owner's task runs this, no subagent.

## Which pull requests

- One task, one pull request. Related issues of a request (same files, texts, screens, or named together): one, with `Fixes #n` and scenario or `No scenario` per issue; one not ready: `Refs #n`, a question in it, "Blocked on me". Unrelated: one each, each closing report names the next.
- An issue split with consent: `Refs #n`, the last `Fixes #n`.
- A Blocker/Major fixed by another ready issue's decided text: same pull request, closes both.
- A glossary term decided in the closed issue: rows named in «Decided» are written into `UBIQUITOUS_LANGUAGE.md` (say so); else the edit goes under "Blocked on me" and the merge waits for the product owner's edit.
- Shipping a feature the marketing page lists as planned, or changing its claims: update `marketing/index.html` and translations in the same pull request (`marketing/README.md`).

## Before each push

1. Before the first push merge `origin/main` (no rebase, no force-push), then `bun run verify`. Each push restarts the full CI: finish the commits first.
2. Closing review: one `code-reviewer` round (skill `slice-review`, own slice for the limit) on code changed since the last reviewed commit (`src/`, `backend/src/`, `backend/migrations/`, `messages/`, `tests/`, `tools/`, `.claude/hooks/`), a merge conflict resolved in app code (`src/`, `backend/src/`, `backend/migrations/`, `messages/`) included (`git show --remerge-diff <merge>`). Only a line in the next round's prompt (none if no round follows): a clean merge or one resolved in `tests/`, `docs/`, generated files; a test-only CI fix with green run; changed test titles or comments; a Minor fix that is test-only, applies the report's fix or has ≤ 5 lines a test pins, seen red where it changes a check or behaviour (#1411). Nothing: only `docs/` or `--update` of `tools/fitness/ratchet.json`. Only a Blocker/Major starts another round. Range across a merge: `git diff <last reviewed> <merge>^1` plus `git diff <merge> <commit>`.

## Open and drive

- Open in English: `Fixes #n` per issue (`Refs #n`: KI case, skill `issue-work`), `.github/pull_request_template.md` with «Type», «Decisions», «Risks» (CI checks), the checklist; subscribe. One comment with all reports (skill `slice-review`, 5) and notes (skill `workflow-review`), later ones as edits (`gh api -X PATCH repos/rudini/Dwello/issues/comments/<id> -F body=@<file>`). Repository settings needed: owner's commands under "Blocked on me" before the push. Cannot wait for CI: say so there, no merge.
- Merge newer `main` only for a conflict or a red check it fixes, not while waiting on the product owner; an app-code conflict gets a `code-reviewer` round on the merge.
- Red CI: fix, push. Read only failing check runs of the latest commit, a log's end or `grep`; one log subagent per round at most.
- Outside review: Copilot, or, when it errs, is silent or could not review, «Fallback review» (MiniMax, `fallback-review.yml`) after CI; treat it as a report (Workflow 6). Status «Outside review» (required) follows it or «No review: …» (merge without, say so). None 15 minutes after CI: re-run the branch's latest «Fallback review»; `workflow_dispatch` (input `pr`) only without any review.
- Before merging read again the check runs, the latest `main` run and open findings. Merge commit once green, review answered, mergeable; or auto-merge once only CI is left and the review is answered, whatever a brief says (#1411). Auto-merge `blocked` 10 minutes after the last required status, all required green: merge directly, never admin bypass. Name the CI screenshot comment (or none) in the closing report.
- A changed `workflow_run` workflow (`fallback-review.yml`, `pr-comments.yml`) runs from `main`: name the next pull request and read its run.

## After the merge

`main` runs full CI, all browsers (pull requests: Chromium, `api`); red opens «CI auf main ist rot». A coordinator splitting a request gives each worker one issue and reads `main` itself; its workers do not wait for `main` (#1411). Else `send_later` ~45 minutes, read the `main` run with the merge (not done: again). Red and this merge's (scenario, `git log`): fix with `Fixes #<that issue>` from this branch restarted on `origin/main`, via this skill; not this merge's: comment on the issue, "Blocked on me".

Done when merged and that run is green or handled, or under "Blocked on me".
