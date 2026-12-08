/**
 * #1529: the user a request acts for, so every Protokoll entry it writes names them without each service passing it on.
 * app.ts starts an empty store per request; the auth middleware fills it once it knows the session
 */

import { AsyncLocalStorage } from 'node:async_hooks';

const store = new AsyncLocalStorage<{ email?: string }>();

/** Synchronously at the start of each request (onRequest): its later steps share this store */
export const startRequest = () => store.enterWith({});

export function actFor(email: string) {
	const current = store.getStore();
	if (current) current.email = email;
}

/** The signed-in person's address as stored, now the user the request acts for */
export function actingAs(email: string) {
	const address = email.trim().toLowerCase();
	actFor(address);
	return address;
}

/** The e-mail address of the signed-in user, or null outside a request with a session */
export const actingUser = () => store.getStore()?.email ?? null;
