import { describe, expect, it } from 'vitest';
import { GET } from '../routes/auth/callback/+server';

// The cookies the callback may delete, recorded by name
function request(query: string) {
	const deleted: string[] = [];
	const cookies = {
		get: (name: string) => (name === 'dwello_session' ? 'session-jwt' : undefined),
		delete: (name: string) => void deleted.push(name),
		set: () => {}
	};
	const url = new URL(`http://localhost:3000/auth/callback${query}`);
	return Promise.resolve(GET({ url, cookies } as never)).then(
		() => ({ deleted }),
		(redirected: { status: number; location: string }) => ({ deleted, redirected })
	);
}

describe('Anmelde-Rückkehr ohne gültigen Ablauf', () => {
	// #1504: any page can send the browser here, so a failed callback must not end a running session
	for (const query of ['?error=access_denied', '', '?code=x&state=y']) {
		it(`lässt die laufende Sitzung bestehen bei «${query || 'ohne Parameter'}»`, async () => {
			const { deleted, redirected } = (await request(query)) as {
				deleted: string[];
				redirected?: { status: number };
			};

			expect(redirected?.status).toBe(303);
			expect(deleted).not.toContain('dwello_session');
			expect(deleted).not.toContain('dwello_xsrf');
			expect(deleted).toContain('dwello_oauth_state');
		});
	}
});
