---
name: workflow-review
description: Notes on the rules that guided a Dwello task, and the collected review of those notes (CLAUDE.md, Workflow 8). Load at the end of a task that changed the app, its tests or tooling (hooks and scripts included; not a task that changes only docs or rules; also a task that ends blocked), at the end of a request that covered several issues, and when the product owner asks for a workflow review.
---

# Workflow review

Rules: `CLAUDE.md` files, `.claude/` skills, agents, hooks, and the documents they make binding. Both steps only write: no rule change, no issue for their findings; the product owner decides. Neither holds up the pull request.

## Notes per task

Before the pull request opens (blocked: before the closing report). From the items «Workflow note: …» (added at once when a rule is unclear, contradicts another, costs effort without benefit, is missing or worked around; ticked when in the note, else under "Found"): one row per point (rule, what happened, proposal) under `## Workflow notes` in the collected comment (skill `pull-request`); a known point «as in <link>» with only what is new. No row for `~/.claude/stop-hook-git-check.sh` (the cloud environment writes it outside the repository and settings; decided 05.11.2026, `workflow-rules-review-2026-11-04.md`, 2, branch `archive/reviews`). Nothing: no heading. Name the notes under "Found".

## Collected review

When asked, or at the end of a multi-issue request (last session). Find the last review by its issue title (`gh api -X GET search/issues -f q='repo:rudini/Dwello is:issue in:title "Workflow rules review"' -f sort=created -f order=desc`); the date in the newest title is the cutoff. Then the notes since (`… is:pr is:merged "Workflow notes" merged:>=<cutoff>'`; older: branch `archive/reviews`). Group by rule; post the review as a new issue titled `Workflow rules review <YYYY-MM-DD>` (template `nfr.md`, label `nfr:maintainability`): pull requests covered, one proposal per group with its count. A proposal may cut a rule, naming its cost and what it caught.

Done when posted, or clearly nothing came up.
