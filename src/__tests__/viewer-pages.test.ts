import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { changeUser } from '$lib/server/users';
import { ownRoleConsequence, roleOptions } from '$lib/roles';
import changed from '../../tests/contracts/user.json';
import readOnly from '../../tests/contracts/viewer-read-only.json';
import { backendMessage, requireChanging } from '$lib/backend-error';

// #1528: the Betrachter reads; a page that only serves to add or change a record refuses them
const PAGES = globSync(
	'src/routes/**/{new,edit,generate,payment-import,move-in,move-out}/+page.server.ts'
);
const locals = (role: string) => ({ user: { role } }) as unknown as App.Locals;
const url = (page: string) =>
	new URL(`http://localhost/${page.replace(/^src\/routes\/|\/\+page\.server\.ts$/g, '')}`);
// the layout of the page's area, e.g. src/routes/config/categories/+layout.server.ts
const layoutOf = (page: string) =>
	page.replace(/^(src\/routes\/(config\/)?[^/]+)\/.*$/, '$1/+layout.server.ts');

describe('Seiten zum Erfassen und Ändern (#1528)', () => {
	it('findet die Seiten', () => {
		expect(PAGES.length).toBeGreaterThan(20);
	});

	// a new page of that kind is in the list by itself and refused by the layout of its area
	it.each(PAGES)('verweigert %s einem Betrachter', (page) => {
		expect(readFileSync(layoutOf(page), 'utf8')).toContain('requireChanging(locals, url)');
		expect(() => requireChanging(locals('viewer'), url(page))).toThrow(
			expect.objectContaining({ status: 403 })
		);
	});

	it.each([
		'/buildings',
		'/buildings/b1',
		'/statements/s1',
		'/config/categories',
		'/contracts/c1/newer'
	])('öffnet einem Betrachter die Seite %s zum Ansehen', (path) => {
		expect(() =>
			requireChanging(locals('viewer'), new URL(`http://localhost${path}`))
		).not.toThrow();
	});

	it('verweigert einem Betrachter mit 403 und sagt warum', () => {
		expect(() => requireChanging(locals('viewer'), url('buildings/new'))).toThrow(
			expect.objectContaining({
				status: 403,
				// SvelteKit 3: an error's body always carries its status
				body: {
					status: 403,
					message:
						'Diese Seite dient dazu, Daten zu erfassen oder zu ändern; das können nur Benutzer mit der Rolle «Administrator» oder «Verwalter». Brauchen Sie hier etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat.'
				}
			})
		);
	});

	it.each(['manager', 'administrator'])('öffnet sie einem Benutzer mit der Rolle %s', (role) => {
		expect(() => requireChanging(locals(role), url('buildings/new'))).not.toThrow();
	});
});

describe('Rolle Betrachter auf der Seite «Benutzer» (#1528)', () => {
	it('bietet die Rolle Betrachter an', () => {
		expect(roleOptions()).toEqual([
			{ value: 'manager', label: 'Verwalter' },
			{ value: 'administrator', label: 'Administrator' },
			{ value: 'viewer', label: 'Betrachter' }
		]);
	});

	it('gibt die Rolle Betrachter und bestätigt sie in Worten', async () => {
		const calls: RequestInit[] = [];
		const fetch = (async (_: string, init: RequestInit) => {
			calls.push(init);
			return Response.json({ ...changed, role: 'viewer' });
		}) as typeof globalThis.fetch;
		const data = new FormData();
		data.set('id', changed.id);
		data.set('role', 'viewer');
		expect(await changeUser(fetch, data)).toEqual({
			changed: `${changed.email} hat jetzt die Rolle «Betrachter».`
		});
		expect(JSON.parse(String(calls[0].body))).toEqual({ role: 'viewer' });
	});

	// Fachreview 1528-1 V-3
	it('nennt vor der eigenen Rolle Betrachter deren Folge', () => {
		expect(ownRoleConsequence('viewer')).toBe(
			'Geben Sie sich die Rolle «Betrachter», können Sie keine Daten mehr ändern und weder Benutzer noch die Einstellungen der Administratoren öffnen. Zurückgeben kann Ihnen die Rolle nur ein anderer Administrator.'
		);
		expect(ownRoleConsequence('manager')).toContain('Geben Sie sich die Rolle «Verwalter»');
	});
});

// Fachreview 1528-1 V-8: no page sends a Betrachter's change; a form open since before the role changed shows this
describe('Ablehnung einer Änderung (#1528)', () => {
	it('sagt dem Betrachter, dass nichts geändert ist und wen er fragt', () => {
		expect(backendMessage(readOnly, 'anders')).toBe(
			'Dwello hat nichts geändert: Mit der Rolle «Betrachter» können Sie die Daten nur ansehen. Brauchen Sie eine Änderung, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat.'
		);
	});
});
