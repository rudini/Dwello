---
name: commit-gates
description: What the five Dwello commit hooks (fallow, deepcheck, testcheck, fitness, commit subject) check and how to fix what they report. Load when one of them blocks a git commit or git push, before committing one slice while the next is in progress, or to check a commit subject first.
---

# Commit gates

Five gates in `.claude/hooks/` check `git commit` and `git push` (on push merge commits too), plus the push guard below. `pre-bash.sh` is the only `PreToolUse` hook on Bash (#1495): it ends at once on a command without git and commit or push, else runs the gates in the order of this skill; a gate's exit 2 blocks with its own message. A blocked command: `CLAUDE.md`, Gotchas; what counts as a git call: `git-calls.mjs`. Fix the finding, never work around a gate.

## Fallow (`fallow-gate.sh`)

New unused exports or files, duplication, complexity/CRAP (`bunx fallow audit`, as CI): un-export, delete, split.
- Svelte CRAP is estimated: move expressions into `$derived` or a function, a loop into a child component in `$lib/<area>` (room under fitness `fat-module`), not beside its page (#1411).
- Only introduced findings block. Duplication in code only touched: check `introduced` in `bunx fallow audit --format json`; never reshape code for an inherited one. Introduced, small, no behaviour change: fix and note it; else ask.
- It audits the working tree: to commit one slice while the next is in progress, `git stash push --keep-index -u`, commit, `git stash pop`.
- A preparing export and its first user: one commit. A script run by hand gets a `package.json` script.
- Clones across translation tables are expected. No base branch: `git fetch origin main:refs/remotes/origin/main`.

## Deepcheck (`deepcheck-gate.sh`)

New or worse shallow modules (`bun run deepcheck:audit`, as CI): fix the design; a deliberate exception `// deepcheck-ignore-file -- reason`.

## Testcheck (`testcheck-gate.sh`)

Tests that pass without checking what they claim, duplicate titles or bodies (`bun run testcheck:audit`, as CI): fix per `tools/testcheck/README.md`, "Rules"; a right test gets `// testcheck-ignore <rule> -- <reason>` above it.

## Fitness (`fitness-gate.sh`)

Commits touching `src/`, `backend/src/`, `tools/fitness/`: `bun run fitness -- --base origin/main` (fat files, layer direction, loosened ratchet; `docs/architecture/fitness-functions.md`). Fix before the code review; new files count once added (`git add -N`).

Before pushing also `--structure` (maintainability of a changed file drops at most 1). It measures HEAD: commit first; shallow clone: `git fetch --unshallow origin main`. To raise a score, cut branches (`??`, `?.`, `||`, `&&`, ternaries) in touched functions (`bunx fallow health --format json`); never split a file for the score (#1411).

## Commit subject (`commit-msg-gate.mjs`)

Subjects against `CLAUDE.md`, "Conventions", at commit (`-m`) and at push for all commits since `origin/main`: reword unpushed ones (`git commit --amend`). Check first: `node .claude/hooks/commit-msg-gate.mjs --check "<subject>"`.

## Push to main (`main-push-guard.mjs`)

Asks, never blocks, before a push resolving to `main` (#713; forms: `tools/claude-hooks/main-push-guard.test.ts`).
