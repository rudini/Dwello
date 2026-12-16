import { describe, expect, it } from 'bun:test';
import { isLinkLocal, resolvesToLinkLocal, type Ki } from '../services/ki-settings.service';
import { kiTarget } from '../services/llm.service';

describe('Adressen, die keine KI sind (#1498)', () => {
	it('erkennt link-lokale Adressen, nicht die des eigenen Netzes', () => {
		for (const address of ['169.254.169.254', '[fe80::1]', 'fe80::1', '0.0.0.0', '::', '::ffff:169.254.169.254', '[::ffff:a9fe:a9fe]', '::a9fe:a9fe']) expect(isLinkLocal(address)).toBe(true);
		for (const address of ['10.0.0.5', '192.168.1.10', '127.0.0.1', '8.8.8.8', '2001:db8::1']) expect(isLinkLocal(address)).toBe(false);
	});

	it('erkennt einen Namen, der zu einer link-lokalen Adresse auflöst', async () => {
		expect(await resolvesToLinkLocal('evil.example', async () => [{ address: '93.184.216.34' }, { address: '169.254.169.254' }])).toBe(true);
		expect(await resolvesToLinkLocal('ki.example', async () => [{ address: '93.184.216.34' }])).toBe(false);
		expect(await resolvesToLinkLocal('gone.example', async () => Promise.reject(new Error('ENOTFOUND')))).toBe(false);
	});
});

// #1498 (security review): the address is checked again before each request, as the name resolves then; a name that does
// not resolve gets nothing either; over http the request goes to the address checked
describe('Anfrage an die gespeicherte KI', () => {
	const ki: Ki = { mode: 'provider', baseUrl: 'https://ki.example/v1', apiKey: 'k', model: 'm', provider: 'P', providerCountry: 'CH', byOperator: false };
	const resolving = (...addresses: string[]) => async () => addresses.map((address) => ({ address }));
	const to = async (target: Promise<{ url: URL; host?: string } | null>) => {
		const found = await target;
		return found && { url: found.url.href, host: found.host };
	};

	it('geht nur an eine Adresse, deren Name jetzt nicht link-lokal auflöst', async () => {
		expect(await to(kiTarget(ki, 'models', resolving('93.184.216.34')))).toEqual({ url: 'https://ki.example/v1/models', host: undefined });
		expect(await kiTarget(ki, 'models', resolving('93.184.216.34', '169.254.169.254'))).toBeNull();
		expect(await kiTarget(ki, 'models', async () => Promise.reject(new Error('ENOTFOUND')))).toBeNull();
	});

	it('geht über http an die geprüfte Adresse, mit dem Namen als Host', async () => {
		const own = { ...ki, baseUrl: 'http://ki-server:8080/v1' };
		expect(await to(kiTarget(own, 'models', resolving('192.168.1.20')))).toEqual({ url: 'http://192.168.1.20:8080/v1/models', host: 'ki-server:8080' });
		expect(await to(kiTarget(own, 'models', resolving('fd00::5')))).toEqual({ url: 'http://[fd00::5]:8080/v1/models', host: 'ki-server:8080' });
	});

	// Gemini review on the pull request: the local KI is the operator's address, checked at the start; a name with both
	// kinds of address goes to the IPv4 one, which a server listening on one kind only takes too
	it('geht an die lokale KI ohne Auflösung, und über http an die IPv4-Adresse eines Namens', async () => {
		const local = { ...ki, mode: 'local' as const, baseUrl: 'http://localhost:11434/v1' };
		expect(await to(kiTarget(local, 'models', resolving('::1', '127.0.0.1')))).toEqual({ url: 'http://localhost:11434/v1/models', host: undefined });
		const own = { ...ki, baseUrl: 'http://ki-server:8080/v1' };
		expect(await to(kiTarget(own, 'models', resolving('fd00::5', '192.168.1.20')))).toEqual({ url: 'http://192.168.1.20:8080/v1/models', host: 'ki-server:8080' });
	});

	// Gemini review on the pull request: an address saved before the rule that is no URL at all counts as not answering
	it('geht an keine gespeicherte Adresse, die keine URL ist', async () => {
		expect(await kiTarget({ ...ki, baseUrl: 'ki server' }, 'models', resolving('93.184.216.34'))).toBeNull();
	});

	it('geht an die KI des Betreibers ohne Prüfung', async () => {
		expect(await to(kiTarget({ ...ki, byOperator: true, baseUrl: 'http://ki-intern:8080/v1' }, 'models', resolving('169.254.1.1')))).toEqual({
			url: 'http://ki-intern:8080/v1/models',
			host: undefined
		});
	});
});
