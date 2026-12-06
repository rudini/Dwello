#!/usr/bin/env bash
# The only PreToolUse hook on Bash (#1495): a command without git and commit or push ends here; any other runs the
# commit gates with the same hook input, started and reported in their former settings.json order and side by side,
# as Claude Code ran separate hooks, so the 120 s timeout covers the slowest gate, not their sum. Each gate keeps its
# own conditions (fitness only on a commit touching src/, backend/src/, tools/fitness/). As separate hooks: a gate's
# exit 2 blocks and only the blocking gates' messages are shown; otherwise stdout (the push guard's ask) and notices
# pass through.
set -uo pipefail

INPUT="$(cat)"
CMD="$(jq -r '.tool_input.command // empty' <<<"$INPUT" 2>/dev/null)" || CMD="$INPUT"
[[ $CMD == *git* && ($CMD == *commit* || $CMD == *push*) ]] || exit 0

HOOKS="$(dirname "${BASH_SOURCE[0]}")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
gates=(fallow-gate.sh deepcheck-gate.sh testcheck-gate.sh fitness-gate.sh commit-msg-gate.mjs main-push-guard.mjs)
for gate in "${gates[@]}"; do
	case $gate in
		*.mjs) node "$HOOKS/$gate" ;;
		*) "$HOOKS/$gate" ;;
	esac <<<"$INPUT" >"$TMP/$gate.out" 2>"$TMP/$gate.err" &
	pids+=($!)
done
blocked=()
for i in "${!gates[@]}"; do
	wait "${pids[$i]}"
	[ $? -eq 2 ] && blocked+=("${gates[$i]}")
done

if [ ${#blocked[@]} -gt 0 ]; then
	for gate in "${blocked[@]}"; do cat "$TMP/$gate.err" >&2; done
	exit 2
fi
for gate in "${gates[@]}"; do
	cat "$TMP/$gate.out"
	cat "$TMP/$gate.err" >&2
done
