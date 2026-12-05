---
name: tdd
description: Test-driven development. Use when the user wants to build features or fix bugs test-first, mentions "red-green-refactor", or wants integration tests.
---

# Test-Driven Development

Tests verify behavior through public interfaces, not implementation details: a test that breaks on a refactoring that kept the behavior was testing the implementation. Layers, runners and test doubles in Dwello, with the few allowed mocks: `docs/test-pyramid.md` (never a mocked database; outside systems replaced at the boundary).

## One test at a time

Do not write all tests first and then all implementation ("horizontal slicing"): tests written in bulk test imagined behavior and the shape of things, and they pass when behavior breaks. Write one test, make it pass, then the next; each test answers what the last cycle taught.

```
WRONG (horizontal):
  RED:   test1, test2, test3
  GREEN: impl1, impl2, impl3

RIGHT (vertical):
  RED→GREEN: test1→impl1
  RED→GREEN: test2→impl2
  RED→GREEN: test3→impl3
```

## Workflow

1. **Plan:** read `UBIQUITOUS_LANGUAGE.md`, so test names and interfaces use the domain's words. Decide the interface changes and the behaviors to test (the ones the scenario and the task or issue name, critical paths, complex logic), and list the behaviors in the task's checklist (the draft of the pull-request description, `CLAUDE.md`, Workflow 8). Look for deep modules (small interface, deep implementation, `tools/deepcheck/README.md`); the commit hook checks them. Do not wait for approval: the scenario and the task already say what to build (`CLAUDE.md`, "When to ask").
2. **Tracer bullet:** one test for the first behavior, red, then the least code that turns it green. It proves the path end to end.
3. **Loop:** for each further behavior, one test, red, then only enough code to pass it; nothing for tests not yet written.
4. **Refactor:** once all tests pass, remove duplication (in code the change only touches: skill `commit-gates`) and deepen shallow modules in the code the change touches, running the tests after each step; a problem the new code reveals in code it does not touch is asked first or becomes open work (`CLAUDE.md`, "When to ask"). Refactor only while green: with a red test, a failure no longer tells whether the refactoring or the missing code caused it.

## Seen red (`CLAUDE.md`, Workflow 2)

- A test must fail before the code changes. One written after the code shows its red by taking the code out again, and so does a test of what new code must refuse when the base answers the same (take the guard out). A scenario with several new behaviours is seen red at each behaviour's own step, not only at the first.
- A test or scenario that pins behaviour the base commit already shows and the change keeps (or that an issue asks to pin), never one of a bug fix, needs no red run; the commit that adds it says so in its message (for a commit already under review, the pull request text or the next commit's message). A scenario added for a fix whose lower-layer test was seen red needs no red run of its own.
- A test only CI can run (it needs a tool the sandbox lacks, e.g. Docker for an installer) and whose red run would cost a CI round for no gain: its commit says `Not seen red: runs only in CI (<reason>)` and the pull request lists it.
- Every bug fix first gets a test that reproduces it, at the lowest layer that can show it (unit, DOM or `*.pg.test.ts`).
