---
name: issue-work
description: When a Dwello GitHub issue is ready, how its decisions are recorded and closed, and what working on one means. Load before starting an issue ("Setze #n um", "work on #n"), before opening, labelling or closing an issue, and when a product owner confirms or records a decision.
---

# Issue work

- Ready: its decisions are in its text; `needs-decision` is not. Changing a text or step of a non-`@wip` scenario on `main` needs approval in «Decided (product owner)», until then `needs-decision` (add it where missing; to ask, list each scenario holding a sentence or fragment of the current text, as `dwello-grill` step 1). Before starting, ask if an open `needs-decision` issue on the same data would change the outcome.
- Confirmed "Proposed (confirm before starting)": rename it "Decided (product owner)", remove the label. A decision issue loses it once decided and then closes; if code must change, only once implemented or an implementation issue exists (a request to implement it makes the decision the requirement, `Fixes #n`).
- "Setze #n um": its "Done means" plus the workflow's is the finish line; its bullets become the checklist and the step-1 scenarios; `Fixes #n` (split or related: skill `pull-request`).
- KI case: an allocability prompt change needs `llm:eval` (`backend/CLAUDE.md`). Only without OpenRouter: merge with `Refs #n`, the run under "Blocked on me"; the session given the result closes the issue if the score held and the named cases are right, else reworks it.
- An issue approving gate changes holds no open proposals; its open points get their own issue (as #1546).
- A decided legal text also approves its page's and scenario's «Stand» date in the same pull request (`Spec change approved: #<n>`).
- An issue wrong in a detail that leaves the task unchanged (wrong cause; a prescribed text naming a place the app lacks, shortened by that place only): follow the code, say so in the pull request (and the issue if open). A later product-owner decision on a prescribed text wins; name both. Other changes to decided texts or values are the product owner's.
- Issues: GitHub MCP tools or `gh api repos/rudini/Dwello/issues/<n>` (`gh issue view` can fail).
