import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const deploy = readFileSync(fileURLToPath(new URL('../../.github/workflows/deploy-site.yml', import.meta.url)), 'utf8');

// #1510: the host key is pinned, never read from the network on the run, where a man in the middle would hand out its own
describe('Webseite hochladen', () => {
	it('lädt über SFTP nur hoch, wenn der Host-Schlüssel hinterlegt ist, und liest ihn nie aus dem Netz', () => {
		expect(deploy).toContain('if [ -z "$KNOWN_HOSTS" ]; then');
		expect(deploy).toContain('SITE_SFTP_KNOWN_HOSTS is not set');
		// no call of ssh-keyscan on the run: only comments and the error text name it
		expect(deploy.split('\n').filter((line) => line.includes('ssh-keyscan') && !line.trim().startsWith('#') && !line.includes('::error::'))).toEqual([]);
	});
});
