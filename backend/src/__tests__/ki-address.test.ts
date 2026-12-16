import { describe, expect, it } from 'bun:test';
import { isLinkLocal, resolvesToLinkLocal, type Ki } from '../services/ki-settings.service';
import { sendable } from '../services/llm.service';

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
// not resolve gets nothing either
describe('Anfrage an die gespeicherte KI', () => {
	const ki: Ki = { mode: 'provider', baseUrl: 'https://ki.example/v1', apiKey: 'k', model: 'm', provider: 'P', providerCountry: 'CH', byOperator: false };
	const resolving = (...addresses: string[]) => async () => addresses.map((address) => ({ address }));

	it('geht nur an eine Adresse, deren Name jetzt nicht link-lokal auflöst', async () => {
		expect(await sendable(ki, resolving('93.184.216.34'))).toBe(true);
		expect(await sendable(ki, resolving('169.254.169.254'))).toBe(false);
		expect(await sendable(ki, async () => Promise.reject(new Error('ENOTFOUND')))).toBe(false);
	});

	it('geht an die KI des Betreibers ohne Prüfung', async () => {
		expect(await sendable({ ...ki, byOperator: true, baseUrl: 'http://ki-intern:8080/v1' }, resolving('169.254.1.1'))).toBe(true);
	});
});
