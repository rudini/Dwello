import { describe, expect, it } from 'bun:test';
import { isLinkLocal, resolvesToLinkLocal } from '../services/ki-settings.service';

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
