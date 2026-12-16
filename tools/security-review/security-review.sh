#!/usr/bin/env bash
# The packet and the gate of the `security-reviewer` subagent (#1605), around Cloudflare's security-audit skill
# (https://github.com/cloudflare/security-audit-skill, mode «Diff review»). The skill is read at one pinned commit,
# never at its head; to update it, change SKILL_SHA here after reading the skill's changes.
#   security-review.sh packet <worktree> <out-dir>   writes <out-dir>/review-packet.md and review-meta.json
#   security-review.sh gate <worktree> <out-dir>     checks <out-dir>/review-output.txt, writes review-report-full.md
#                                                    and the short review-comment.md for the pull request (#1705)
# Exit status of `packet`: 0 packet written, 10 nothing to review. Of `gate`: 0 pass, 1 a finding blocks (critical, or
# high with confidence medium or more), 2 the review did not run, 4 the packet did not hold every changed line.
set -euo pipefail

SKILL_SHA=b76cf16b6b6b9d386f37ca15dbc8b4d292c9a7f6
SKILL_DIR="${SECURITY_AUDIT_SKILL_DIR:-${TMPDIR:-/tmp}/security-audit-skill-$SKILL_SHA}"
BASE="${SECURITY_REVIEW_BASE:-origin/main}"

[ $# -eq 3 ] && [[ $1 == packet || $1 == gate ]] || { echo "usage: $0 packet|gate <worktree> <out-dir>" >&2; exit 2; }
mode=$1 worktree=$2 out=$3

if [ ! -f "$SKILL_DIR/skills/security-audit/diff-review/gate.cjs" ]; then
	# a directory given by SECURITY_AUDIT_SKILL_DIR is never fetched into or deleted; the default cache is cloned beside
	# itself and moved in, so a failed clone leaves nothing behind (status 2, not git's 128)
	[ -z "${SECURITY_AUDIT_SKILL_DIR:-}" ] || { echo "security-review: $SKILL_DIR holds no copy of the skill" >&2; exit 2; }
	rm -rf "$SKILL_DIR.part"
	if ! { GIT_LFS_SKIP_SMUDGE=1 git clone -q https://github.com/cloudflare/security-audit-skill "$SKILL_DIR.part" &&
		git -C "$SKILL_DIR.part" checkout -q "$SKILL_SHA"; }; then
		rm -rf "$SKILL_DIR.part"
		echo "security-review: could not fetch the skill at $SKILL_SHA" >&2
		exit 2
	fi
	rm -rf "$SKILL_DIR"
	mv "$SKILL_DIR.part" "$SKILL_DIR"
fi
[ "$(git -C "$SKILL_DIR" rev-parse HEAD)" = "$SKILL_SHA" ] || { echo "security-review: $SKILL_DIR is not at $SKILL_SHA" >&2; exit 2; }
diff_review="$SKILL_DIR/skills/security-audit/diff-review"
mkdir -p "$out"

if [ "$mode" = packet ]; then
	exec node "$diff_review/build-packet.cjs" --repo "$worktree" --base "$BASE" --out "$out/review-packet.md" --meta "$out/review-meta.json"
fi
# the full report stays with the author; the pull request gets the short form (#1705)
rm -f "$out/review-comment.md" "$out/review-result.json"
status=0
node "$diff_review/gate.cjs" --input "$out/review-output.txt" --meta "$out/review-meta.json" --repo "$worktree" \
	--markdown "$out/review-report-full.md" --json "$out/review-result.json" || status=$?
# a failure here keeps the gate's status, and never turns a pass into one (code review 1705 C-2)
node "$(dirname "$0")/short-comment.mjs" "$out" "$status" || { echo "security-review: no short comment written" >&2; [ "$status" -ne 0 ] || status=2; }
exit "$status"
