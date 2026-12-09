import * as jose from 'jose';
import { app } from '../../app';

const devSecret = new TextEncoder().encode(process.env.JWT_SECRET || 'development-secret-key-change-in-production');

/** JWT for the signed-in property manager, signed like the BFF does */
export const signToken = (key = devSecret, audience = 'dwello-app', issuer = 'dwello') =>
	new jose.SignJWT({ email: 'verwalter@example.com', name: 'Verwalter', provider: 'google' })
		.setProtectedHeader({ alg: 'HS256' })
		.setSubject('verwalter')
		.setIssuer(issuer)
		.setAudience(audience)
		.setIssuedAt()
		.setExpirationTime('1h')
		.sign(key);

/** Call the API as the signed-in property manager */
export const callApi = async (path: string, init: RequestInit = {}) =>
	app.handle(
		new Request(`http://localhost${path}`, {
			...init,
			headers: { ...init.headers, authorization: `Bearer ${await signToken()}` }
		})
	);

// JSON request to an authenticated endpoint, e.g. sendJson('POST', '/api/v1/categories', { name })
export const sendJson = (method: string, path: string, body?: object) =>
	callApi(path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });

/** Call the API as another signed-in person (#1527: users and roles); `sub` as the BFF sets it, e.g. `local:<id>` */
export const callApiAs = async (email: string, path: string, init: RequestInit = {}, provider = 'google', sub = email) =>
	app.handle(
		new Request(`http://localhost${path}`, {
			...init,
			headers: {
				...init.headers,
				...(init.body ? { 'content-type': 'application/json' } : {}),
				authorization: `Bearer ${await new jose.SignJWT({ email, name: email, provider })
					.setProtectedHeader({ alg: 'HS256' })
					.setSubject(sub)
					.setIssuer('dwello')
					.setAudience('dwello-app')
					.setIssuedAt()
					.setExpirationTime('1h')
					.sign(devSecret)}`
			}
		})
	);

/** Call a route that needs no session (#1527: the Einladungslink) */
export const callPublic = (method: string, path: string, body?: object) =>
	app.handle(new Request(`http://localhost${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) }));
