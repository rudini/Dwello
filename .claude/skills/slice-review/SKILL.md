---
name: slice-review
description: How to run the reviewer subagents of a Dwello slice (code-reviewer, fach-reviewer, daten-pruefer, persona) - worktree, prompt, report path, triage. Load before starting any reviewer subagent (CLAUDE.md, Workflow steps 1, 4 to 7), or when the user says "slice-review", "review the slice" or "run the reviewers".
---

# Slice review

`CLAUDE.md`, Workflow 1 and 4 to 7, decides when a reviewer runs, which ones apply, what it needs before it starts, how findings are judged and when to stop. This skill is how to run one.

## 1. Worktree

`code-reviewer`, `fach-reviewer` and `daten-pruefer` each get their own worktree of the commit they review, a local commit on your branch (`<scratchpad>` is your scratchpad directory):

```bash
git worktree add --detach <scratchpad>/review-<slice>-<reviewer> <commit>
```

Personas get no worktree, only the running app (`docs/design/tools/persona-stack.sh`). Reviewers run no tests: they judge the checks and results the prompt names. Reading `node_modules` is denied to you and to reviewers: read a dependency through `node -e "import('<package>')…"` or a test.

## 2. The prompt

Every prompt names the requirement (the scenario, the issue's "Done means", or the request in its words) and the report path. Every reviewer writes it to your scratchpad: `<slice>-review-<n>.md` (`code-reviewer`), `<slice>-fachreview-<n>.md` (`fach-reviewer`), `<slice>-datenpruefung-<n>.md` (`daten-pruefer`), `<persona>-<slice>.md` (`persona`). Reports never go into the repository (#1495; the old ones are on the branch `archive/reviews`). Add per agent:

- `code-reviewer`: the worktree, the commit range (`git diff <base> <commit>`), the checks you ran on that commit and whether they passed (a check run before a later change, run again).
  Before you start it, check the three gaps it reported most often (#852): each change a user can see has a scenario or `No scenario: <reason>`; each new screen state has its rows in `tests/a11y/screens.json`, `accessibility.feature` and `sprachen-bildschirme.feature`; each refusal the UI shows carries a code with a message `backend_<code>`.
- `fach-reviewer`: the worktree and the subject: the `@wip` scenario before implementation, or the diff and the screens it changes.
- `daten-pruefer`: the worktree, the change, the affected records, and that the app is running.
- native read (a `general-purpose` subagent reading fr, it or en as a native speaker, when an issue asks for one): the keys it reads; it returns only the keys it changes, as rows `key | old | new`, and lists keys with a placeholder or ICU escape (`{area}`, an escaped brace) in a table of their own, so they are pasted by hand. Run it before the step-1 `fach-reviewer` closes, so legal-text changes of the read go into that round, not an extra one.
- `persona`: the persona, a task on what the change touches (never the code), that the app runs on :3300, the building of the demo data it may save in only when its task needs saving, and for a failure state or blocking demo records the request to fail or the SQL you ran (`docs/design/personas/README.md`, "Running a review").

Which reviewers a step needs (`CLAUDE.md`, Workflow 1 and 5), and when one is left out:

- **`fach-reviewer` before implementing** (Workflow 1): commit the `@wip` scenario locally first; ask it for a whole text it should write in its first round, not per finding. Texts a `fach-reviewer` report already gives word for word in all four languages need no review of their own: pin them in a test. Until it reports back, the behaviours whose domain rules, terms or texts it reads get tests and E2E steps that fail, but none of them turns green: no production code for them, no texts in `messages/*.json`; fix its findings before the first of them turns green. A behaviour it does not read (no domain rule, term or text: a focus move, a layout fix) follows `tdd` meanwhile. A finding that waits for a product decision gets its tests after the decision.
- **Feature review** (Workflow 5): no persona for a text the issue decided whose `fach-reviewer` round read it in all four languages. `daten-pruefer` runs after the persona whose records it needs (one that leaves them in the state to check); an amount none of them shows stays with its tests. Without the Agent tool: hand-over (4); with no session to hand over to, push, open the pull request as a draft and list the missing reviews under "Blocked on me".

For a re-review give only the delta, the open finding IDs and the previous report. Then keep working in your tree while it runs, but do not amend or rebase the reviewed commits.

## 3. Triage

1. Judge and fix the findings (`CLAUDE.md`, Workflow 6):
   - Every report gives severity (Blocker / Major / Minor) and evidence (file:line or reproduction steps). Check the evidence before acting; reject a finding with a reason when it does not hold.
   - A fix that changes behavior (a help or error text the user sees included) gets a failing test first. A wording fix of a translation that a reviewer named and checked needs none, also when it answers a persona finding: the report is the evidence. Any other fixed persona finding is closed by a test that shows it (scenario or lower layer, red before the fix).
   - A persona runs again only when a fix adds a text or screen state it has not seen, and then only the personas whose finding the fix answers, with a task on just the screens of that finding.
   - Persona "Beobachtungen": check each on the base commit. One the change caused or made more visible (the persona met it in its task on this change) is a finding of the slice; the others stay in the persona's report. A Minor stays in the reports, also one two or more personas meet; when it is small, in the place the change touches and needs no decision of mine, fix it in the same pull request (`CLAUDE.md`, "Open work").
   - Rounds (`CLAUDE.md`, Workflow 7): a round is one run of one reviewer on one slice; fixes of feature-review Blockers/Majors form a new slice, fixes of Minors get no round of their own (the closing round of skill `pull-request` reviews them). What stays open when the task ends: `CLAUDE.md`, "Done means".
   - What may stay open when the task ends (`CLAUDE.md`, "Done means"): only a Blocker/Major that needs a product decision (it contradicts what the issue decided) or existed before the change (it shows on the base commit too, and the change does not make it more visible or contradictory; one a persona meets in its task on this change counts as more visible; one rejected on its evidence needs no such judgment). Both go under "Blocked on me" and become open work, and the pull request is merged only after the product owner answered, or recorded in that issue that it does not hold the merge. A Minor is fixed when trivial, else it stays in its report. A finding that breaks a rule of `tests/e2e/CLAUDE.md`, "Rules" (isolation, negative checks) counts as Major, whatever its rating.
2. Findings of different reviewers with one cause are one fix and one test. Rejected findings and their reasons go under "Found" in the closing report.
3. Remove the worktree: `git worktree remove <path>` (no `--force`: the links are ignored).

When a reviewer stops without a review (no worktree named, app not reachable), fix the cause and start it once more; when `git worktree remove` refuses, look at `git -C <path> status` and remove only what you created. A second failure of either goes under "Blocked on me".

## 4. Hand-over

A session without the Agent tool (a worker of a coordinator) prepares each prompt as in 2 and sends it to the session that started it, one message per reviewer, with these fields: reviewer, requirement, worktree (created by the worker as in 1), range (skill `pull-request`, step 2), checks run and their result, report path, round number and the open IDs. The starting session runs the reviewer and answers with the report path; triage (3) stays with the worker.

## 5. Reports in the pull request

The reports of all rounds go into one collected comment on the pull request (skill `pull-request`): per report a `<details>` block with its name as summary and the report as body, and after each finding its status (fixed in `<commit>`, rejected: reason, Blocked on me: #n). A comment holds at most 65,536 characters: when the reports would exceed about 60,000 (`wc -m`), post one comment per reviewer instead (`## Reports: <reviewer>`), and split a reviewer's comment by round when it alone is too long. Until the pull request exists they stay in the scratchpad; the checklist in the pull request description gets one item per review round naming its report.

Done when every report is in your scratchpad for that comment, every Blocker/Major is fixed, rejected with a reason or under "Blocked on me", and the worktrees of this round are removed.
