#!/usr/bin/env bash
# The checks before a task is complete (CLAUDE.md, "Done means"), in the order the former list
# «Before marking anything complete» gave them; runs them all and fails if one failed.
#   bun run verify [test files...] [--e2e <playwright args...>]
# Test files are those that read a changed file as text, which `vitest --changed` cannot see: paths
# under backend/ run with `bun test`, the others with vitest. Arguments after --e2e go to `bun run test:e2e`
# (e.g. --e2e -g "Szenarioname"); without them no E2E run.
cd "$(git rev-parse --show-toplevel)" || exit 1

tests=() backend=() e2e=()
while [ $# -gt 0 ]; do
	case $1 in
		--e2e) shift; e2e=("$@"); break ;;
		backend/*) backend+=("${1#backend/}") ;;
		*) tests+=("$1") ;;
	esac
	shift
done

changed=$(git diff --name-only origin/main...; git diff --name-only HEAD; git ls-files --others --exclude-standard)
# rule files these tests read as text: CLAUDE.md files, .claude/, READMEs (deepcheck), the PR template (check-issues)
if grep -qE '(^|/)(CLAUDE|README)\.md$|^\.claude/|^\.github/pull_request_template\.md$' <<<"$changed"; then
	tests+=(src/__tests__/open-work.test.ts tools/claude-hooks/commit-msg-gate.test.ts tools/open-work/check-issues.test.ts tools/deepcheck/test/readme.test.ts)
fi

# a browser not installed here (the cloud container has only Chromium) is left out and named, not failed (#1705)
skipped=''
if [ ${#e2e[@]} -gt 0 ] && ! grep -q -- '--project' <<<"${e2e[*]}"; then
	skipped=$(node -e "const p = require('@playwright/test'), fs = require('fs'); console.log(['firefox', 'webkit'].filter((b) => !fs.existsSync(p[b].executablePath())).join(' '))")
	if [ -n "$skipped" ]; then
		for project in api chromium firefox webkit; do grep -qw "$project" <<<"$skipped" || e2e+=("--project=$project"); done
	fi
fi

failed=()
run() {
	echo "== $*"
	"$@" || failed+=("$*")
}

run bun run lint
run node tools/claude-md-size/check.mjs
run bun run check
run bun run fitness -- --base origin/main --structure
run bash -c 'cd backend && bun run type-check'
run bunx vitest run --changed origin/main
[ ${#tests[@]} -gt 0 ] && run bunx vitest run "${tests[@]}"
[ ${#backend[@]} -gt 0 ] && run bash -c 'cd backend && bun test "$@"' _ "${backend[@]}"
[ ${#e2e[@]} -gt 0 ] && run bun run test:e2e -- "${e2e[@]}"
run bash -c 'git diff --name-only --diff-filter=A -z origin/main... | xargs -0 -r bunx prettier --check --ignore-unknown'

[ ${#backend[@]} -gt 0 ] || ! grep -q '^backend/' <<<"$changed" || echo 'verify: backend/ changed, but no backend tests were named'
[ ${#e2e[@]} -gt 0 ] || echo 'verify: no E2E run; name the affected scenarios after --e2e unless the change has none'
[ -z "$skipped" ] || echo "verify: E2E without $skipped, not installed here; CI runs them"
if [ ${#failed[@]} -gt 0 ]; then
	printf 'verify: failed: %s\n' "${failed[@]}"
	exit 1
fi
echo 'verify: the checks that ran passed'
