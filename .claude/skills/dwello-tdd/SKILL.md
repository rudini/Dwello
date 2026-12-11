---
name: dwello-tdd
description: Test-driven development. Use when the user wants to build features or fix bugs test-first, mentions "red-green-refactor", or wants integration tests.
---

# Test-Driven Development

Test behaviour through public interfaces; a test that breaks on a behaviour-keeping refactoring tests the implementation. Layers and allowed doubles: `docs/test-pyramid.md`.

1. **Plan:** names and interfaces in the words of `UBIQUITOUS_LANGUAGE.md`; list the behaviours (scenario, task, critical paths, complex logic) in the checklist; prefer deep modules (`tools/deepcheck/README.md`). Do not wait for approval.
2. **Vertical:** one test, red, the least code to green, then the next; never tests in bulk. The first proves the path end to end.
3. **Refactor** only while green, testing each step: remove duplication (only-touched code: skill `commit-gates`), deepen touched shallow modules; problems in untouched code: ask or open an issue.

## Seen red (`CLAUDE.md`, Workflow 2)

- A test fails before the code changes. Written after it, or for a refusal the base already gives: take the code or guard out. Several new behaviours in a scenario: red at each one's step.
- Pinning behaviour the base shows and the change keeps (or an issue asks to pin), never a bug fix's: no red run, the commit message says so (under review: pull request or next commit). A scenario for a fix whose lower test was seen red: none.
- Only CI can run it (tool missing) and red would cost a CI round: commit says `Not seen red: runs only in CI (<reason>)`, the pull request lists it.
- A bug's reproducing test sits at the lowest layer showing it (unit, DOM, `*.pg.test.ts`).
