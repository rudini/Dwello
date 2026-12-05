/**
 * #1527: Dwello always keeps one active Administrator
 */

import { describe, expect, it } from 'bun:test';
import { leavesNoAdministrator } from '../services/user-change.service';

describe('Letzter Administrator', () => {
	it('verweigert dem einzigen aktiven Administrator die Rolle Verwalter', () => {
		expect(leavesNoAdministrator(['a'], 'a', { role: 'manager' })).toBe(true);
	});

	it('verweigert, den einzigen aktiven Administrator zu deaktivieren', () => {
		expect(leavesNoAdministrator(['a'], 'a', { active: false })).toBe(true);
	});

	it('lässt einen von zwei Administratoren die Rolle abgeben und deaktivieren', () => {
		expect(leavesNoAdministrator(['a', 'b'], 'a', { role: 'manager' })).toBe(false);
		expect(leavesNoAdministrator(['a', 'b'], 'a', { active: false })).toBe(false);
	});

	it('lässt den einzigen Administrator Administrator bleiben und einen Verwalter deaktivieren', () => {
		expect(leavesNoAdministrator(['a'], 'a', { role: 'administrator', active: true })).toBe(false);
		expect(leavesNoAdministrator(['a'], 'v', { active: false })).toBe(false);
	});
});
