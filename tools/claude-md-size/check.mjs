// CLAUDE.md files are read on every model call (#1495): each stays under its size limit (#1594).
// Raising a limit is a gate change (CLAUDE.md, "When to ask"). Usage: node check.mjs [root]
import { statSync } from 'node:fs';
import { join } from 'node:path';

export const LIMITS = { 'CLAUDE.md': 8192, 'tests/e2e/CLAUDE.md': 6144, 'backend/CLAUDE.md': 5120 };

/** @param {string} root */
export function oversized(root) {
	return Object.entries(LIMITS)
		.map(([file, limit]) => ({ file, limit, size: statSync(join(root, file)).size }))
		.filter((f) => f.size > f.limit);
}

if (import.meta.main) {
	const over = oversized(process.argv[2] ?? '.');
	for (const { file, size, limit } of over) {
		console.error(`${file} has ${size} bytes, limit ${limit}: cut a rule or move it to a skill; do not raise the limit.`);
	}
	process.exit(over.length ? 1 : 0);
}
