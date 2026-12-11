---
name: dwello-grill
description: Interview the product owner about one Dwello issue, or a request that has none yet, until every decision it needs is settled, then write the answers into the issue's "Decided (product owner)" section. Use when the user says "grill me", "/dwello-grill", "interview me about #n" or asks to settle the open questions of an issue before it is implemented.
---

# Grill me

1. Read the issue (or request) and the code and docs it touches. List each open decision: values, texts the landlord sees, edges (empty, failing, legal limits), scope. For a screen change, list each scenario not `@wip` on `main` whose steps reach the changed element (`grep -rn` its test id, text key, step texts in `tests/e2e/features` and `tests/e2e/steps`; for a text, every sentence and fragment of its current value, #1411): each one broken gets a question or a line in the decision.
2. Ask in rounds of at most four (`AskUserQuestion`), most consequential first, each option with its consequence for the landlord and source (code, Fedlex, glossary), your recommendation first.
3. Stop when all are answered or the product owner says so; never ask what code or docs decide.
4. Check each decided text against every case the code produces for it (empty, missing, outside the period); a misfit is one more question.
5. Write into the issue (none: open one from a template, after `search_issues`): "Decided (product owner)", one bullet per decision in the owner's terms; open points under "Proposed (confirm before starting)" with `needs-decision`, removed when none are left. Change nothing else.

Done when the issue is updated and the decisions written and left open are named, one line each.
