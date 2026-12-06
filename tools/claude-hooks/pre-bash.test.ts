import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const DISPATCHER = fileURLToPath(new URL('../../.claude/hooks/pre-bash.sh', import.meta.url));
const SETTINGS = fileURLToPath(new URL('../../.claude/settings.json', import.meta.url));
const GATES = ['fallow-gate.sh', 'deepcheck-gate.sh', 'testcheck-gate.sh', 'fitness-gate.sh', 'commit-msg-gate.mjs', 'main-push-guard.mjs'];

/**
 * A copy of the dispatcher beside stand-in gates: each appends its name and its stdin's command to `ran`; `behaviour`
 * gives one its shell body after that (exit 2 with a message, a JSON line on stdout)
 */
function install(behaviour: Record<string, string> = {}): { hooks: string; ran: () => string[] } {
	const hooks = join(mkdtempSync(join(tmpdir(), 'pre-bash-')), '.claude/hooks');
	mkdirSync(hooks, { recursive: true });
	copyFileSync(DISPATCHER, join(hooks, 'pre-bash.sh'));
	const log = join(hooks, 'ran');
	for (const gate of GATES) {
		const record = `require('node:fs').appendFileSync(${JSON.stringify(log)}, ${JSON.stringify(gate)} + ' ' + JSON.parse(require('node:fs').readFileSync(0, 'utf8')).tool_input.command + '\\n');`;
		const body = gate.endsWith('.mjs')
			? `import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\n${record}\n${behaviour[gate] ?? ''}\n`
			: `#!/usr/bin/env bash\nnode -e ${JSON.stringify(record)}\n${behaviour[gate] ?? ''}\n`;
		writeFileSync(join(hooks, gate), body);
		chmodSync(join(hooks, gate), 0o755);
	}
	return { hooks, ran: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []) };
}

/** Runs the dispatcher the way Claude Code runs a PreToolUse hook */
const dispatch = (hooks: string, command: string) =>
	spawnSync('bash', [join(hooks, 'pre-bash.sh')], {
		input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: tmpdir() }),
		encoding: 'utf8',
		timeout: 30_000
	});

describe('PreToolUse dispatcher (#1495)', () => {
	it.each(['ls -la', 'bun run lint', 'git status && git log --oneline -1', 'echo commit', 'grep -rn push src'])(
		'starts no gate for «%s»',
		(command) => {
			const { hooks, ran } = install();
			expect(dispatch(hooks, command)).toMatchObject({ status: 0, stdout: '', stderr: '' });
			expect(ran()).toEqual([]);
		}
	);

	it.each(['git commit -m "fix(tenants): x"', 'git push -u origin feature', 'git add . && git -C /tmp commit -m x'])(
		'starts every gate with the hook input for «%s»',
		(command) => {
			const { hooks, ran } = install();
			expect(dispatch(hooks, command).status).toBe(0);
			expect(ran().sort()).toEqual(GATES.map((gate) => `${gate} ${command}`).sort());
		}
	);

	it('blocks when one gate blocks, with that gate’s message, and still runs the gates after it', () => {
		const { hooks, ran } = install({
			'deepcheck-gate.sh': 'echo "deepcheck-gate: notice" >&2',
			'testcheck-gate.sh': 'echo "testcheck-gate: blocked: changed tests fail the test gate" >&2; exit 2'
		});
		const result = dispatch(hooks, 'git commit -m x');
		expect(result.status).toBe(2);
		expect(result.stderr).toBe('testcheck-gate: blocked: changed tests fail the test gate\n');
		expect(ran()).toHaveLength(GATES.length);
	});

	it('gives the messages of several blocking gates in gate order', () => {
		const { hooks } = install({
			'fallow-gate.sh': 'echo "fallow-gate: blocked" >&2; exit 2',
			'commit-msg-gate.mjs': "console.error('commit-msg-gate: blocked'); process.exit(2);"
		});
		expect(dispatch(hooks, 'git commit -m x')).toMatchObject({ status: 2, stderr: 'fallow-gate: blocked\ncommit-msg-gate: blocked\n' });
	});

	it('passes the push guard’s ask through on stdout and the notices of passing gates on stderr', () => {
		const ask = '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask"}}';
		const { hooks } = install({
			'fitness-gate.sh': 'echo "fitness-gate: bun not on PATH, skipping fitness." >&2',
			'main-push-guard.mjs': `console.log(${JSON.stringify(ask)});`
		});
		expect(dispatch(hooks, 'git push origin main')).toMatchObject({
			status: 0,
			stdout: `${ask}\n`,
			stderr: 'fitness-gate: bun not on PATH, skipping fitness.\n'
		});
	});

	it('runs the gates side by side, as separate hooks did, so the slowest alone takes the 120 s, not their sum', () => {
		const { hooks } = install({
			'fallow-gate.sh': 'for i in $(seq 100); do [ -e "$(dirname "$0")/guard-ran" ] && exit 0; sleep 0.1; done; echo "fallow-gate: waited" >&2; exit 2',
			'main-push-guard.mjs': "require('node:fs').writeFileSync(new URL('guard-ran', import.meta.url), '');"
		});
		expect(dispatch(hooks, 'git commit -m x')).toMatchObject({ status: 0, stderr: '' });
	});

	it('does not block when a gate crashes with another exit code, like a hook of its own', () => {
		const { hooks, ran } = install({ 'fallow-gate.sh': 'echo "boom" >&2; exit 1' });
		expect(dispatch(hooks, 'git commit -m x')).toMatchObject({ status: 0, stderr: 'boom\n' });
		expect(ran()).toHaveLength(GATES.length);
	});

	it('is the only PreToolUse hook, on Bash, with the largest timeout the gates had (fitness, 120 s)', () => {
		const settings = JSON.parse(readFileSync(SETTINGS, 'utf8'));
		expect(settings.hooks.PreToolUse).toEqual([
			{ matcher: 'Bash', hooks: [{ type: 'command', command: '"$CLAUDE_PROJECT_DIR"/.claude/hooks/pre-bash.sh', timeout: 120 }] }
		]);
	});
});
