## Session: 2026-12-05 issue #1495, PR 1 (ponytail duplicates)

Issue #1495, PR 1 only: local ponytail skill copies vs. the plugin `ponytail@ponytail`. No scenario: workflow tooling only.

- [x] Compare the local copies with the plugin (upstream DietrichGebert/ponytail): `ponytail-review` is identical to upstream `003cd40`, not Dwello-adapted; `ponytail` adds two Dwello sentences that repeat `CLAUDE.md`; `ponytail-debt` only excludes `.claude`; six copies, not seven as the issue says
- [x] Cloud sessions do not install plugins (#5; `installed_plugins.json` empty in this session): product owner refined the decision, recorded in #1495
- [x] Delete `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`; keep `ponytail` and `ponytail-review`, so `CLAUDE.md` and `code-reviewer.md` need no change
- [x] Reviews: none (no app code, tests or tools changed)
- [x] Archive session, PR: pushed after this archive (`Refs #1495`)
