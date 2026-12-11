import { describe, expect, it } from 'vitest';
import { GET } from '../routes/backup/sheet/+server';

describe('GET /backup/sheet', () => {
	// #1506: the Notfallblatt opened in the browser runs in a sandbox and cannot be framed
	it('schützt das Notfallblatt mit einer Content-Security-Policy', async () => {
		const fetch = async () => new Response('%PDF', { headers: { 'content-disposition': 'attachment; filename="blatt.pdf"' } });

		const response = await (GET as (event: never) => Promise<Response>)({ fetch, url: new URL('http://localhost/backup/sheet') } as never);

		expect(response.headers.get('Content-Security-Policy')).toBe("sandbox; frame-ancestors 'none'");
	});
});
