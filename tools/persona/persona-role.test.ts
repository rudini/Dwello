import { decodeJwt } from 'jose';
import { describe, expect, it } from 'vitest';

// loaded by URL, so the type check leaves the plain ES module of docs/design/tools alone
const kit: string = new URL('../../docs/design/tools/persona-kit.mjs', import.meta.url).href;
const sessionToken = async (role: string | undefined): Promise<string> => (await import(kit)).sessionToken(role);

// #1607, 5: persona-stack.sh --role sets the persona's role; the kit's session names a person of that role
describe('Rolle der Persona', () => {
	it('nennt im Sitzungs-Cookie eine Person der gewählten Rolle', async () => {
		const names = await Promise.all(['administrator', 'manager', 'viewer'].map(async (role) => decodeJwt(await sessionToken(role)).name));
		expect(names).toEqual(['Ada Administrator', 'Vera Verwalter', 'Bea Betrachter']);
	});

	it('bleibt ohne gewählte Rolle bei Vera Verwalter', async () => {
		expect(decodeJwt(await sessionToken(undefined)).name).toBe('Vera Verwalter');
	});
});
