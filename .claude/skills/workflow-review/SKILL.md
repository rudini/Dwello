---
name: workflow-review
description: Notes on the rules that guided a Dwello task, and the collected review of those notes (CLAUDE.md, Workflow 8). Load at the end of a task that changed the app, its tests or tooling (hooks and scripts included; not a task that changes only docs or rules; also a task that ends blocked), at the end of a request that covered several issues, and when the product owner asks for a workflow review.
---

# Workflow review

The rules: `CLAUDE.md`, `tests/e2e/CLAUDE.md`, `backend/CLAUDE.md`, the skills in `.claude/skills`, the agents in `.claude/agents`, the hooks in `.claude/hooks` and the documents these make binding (`docs/test-pyramid.md`, `docs/design/personas/README.md`, `.github/ISSUE_TEMPLATE/`).

Both steps only write: change no rule, skill, agent or hook because of them, and open no issue for their findings (an exception to "Open work"). The product owner decides which to apply. Neither holds up the pull request.

## Notes per task

When: once a feature is done (also a bug fix a user can see, a change only the operator sees such as CI, startup messages or deployment, or a task that ends blocked); not for a task that changes only docs or rules (a change to a hook or script counts as tooling, not as a rule). Write them before the pull request is opened, or before the closing report when the task ends blocked.

Start from the checklist items «Workflow note: …» (`CLAUDE.md`, Workflow 8): one is added at once whenever a rule is unclear, contradicts another, costs effort without benefit or has to be worked around, and ticked when its point is in the note, or, in a task that writes no note, under "Found". Only where a rule was unclear, contradicted another, was missing, cost effort without benefit, or was worked around: one row per point (rule location, what happened in this task, proposed change) under a heading `## Workflow notes` in the pull request's collected comment (skill `pull-request`). A point an earlier note or review already names gets «as in <link>» and only what is new. The stop hook `~/.claude/stop-hook-git-check.sh` gets no row: the cloud environment writes it at each session start, outside the repository and the product owner's settings (decided 05.11.2026, `workflow-rules-review-2026-11-04.md`, 2, on the branch `archive/reviews`). Nothing came up: no heading. The notes are named under "Found".

## Collected review

When: the product owner asks for one, or at the end of a request that covered several issues (in the session of the last one).

Read the workflow notes no collected review covers yet: the pull-request comments with `## Workflow notes` merged since the last collected review (find it with `gh api -X GET search/issues -f q='repo:rudini/Dwello is:pr "Workflow rules review"'`, then the notes with `gh api -X GET search/issues -f q='repo:rudini/Dwello is:pr is:merged "Workflow notes" merged:>=<its date>'`; notes and reviews before #1495 are files on the branch `archive/reviews`). Group them by rule and post the result as a comment `## Workflow rules review <YYYY-MM-DD>` on the pull request of the session (without one, in the closing report): the pull requests it covers, then one proposal per group with how often it came up. A proposal may also remove or shorten a rule; it names the cost the notes show and what the rule caught in the reports.

Done when the notes or the collected review are posted, or it is clear that nothing came up.
