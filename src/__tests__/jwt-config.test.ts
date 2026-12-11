import { afterEach, describe, it, expect } from 'vitest';
import { env } from '../../tests/mocks/env'; // what vitest provides as $env/dynamic/private
import { cookieConfig, jwtConfig } from '$lib/server/jwt-config';

// #577: .env.example names no JWT_SECRET any more (an installation makes its own); development runs without one,
// with the backend's fallback, production never
const kept = { secret: env.JWT_SECRET, mode: process.env.NODE_ENV };
afterEach(() => {
	env.JWT_SECRET = kept.secret;
	process.env.NODE_ENV = kept.mode;
});

describe('Schlüssel der Sitzungen', () => {
	it('nimmt in der Entwicklung ohne JWT_SECRET den Ersatzschlüssel des Backends', () => {
		env.JWT_SECRET = '';
		process.env.NODE_ENV = 'development';

		expect(jwtConfig.secret).toBe('development-secret-key-change-in-production');
	});

	it('startet in der Produktion nicht ohne JWT_SECRET', () => {
		env.JWT_SECRET = '';
		process.env.NODE_ENV = 'production';

		expect(() => jwtConfig.secret).toThrow('JWT_SECRET');
	});
});

describe('Cookies mit Secure (#1506)', () => {
	const secureWith = (mode: string, flag?: string) => {
		process.env.NODE_ENV = mode;
		env.COOKIE_SECURE = flag as string;
		return cookieConfig.secure;
	};
	afterEach(() => delete (env as Record<string, unknown>).COOKIE_SECURE);

	it('sind in der Produktion ohne Angabe sicher', () => {
		expect(secureWith('production')).toBe(true);
	});

	it('lassen sich in der Produktion nur ausdrücklich abschalten', () => {
		expect(secureWith('production', 'false')).toBe(false);
	});

	it('sind in der Entwicklung ohne Angabe nicht sicher, weil es dort kein HTTPS gibt', () => {
		expect(secureWith('development')).toBe(false);
		expect(secureWith('development', 'true')).toBe(true);
	});
});
