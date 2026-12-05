// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			// The signed-in user, from the session JWT (hooks.server.ts)
			user?: {
				sub: string;
				email: string;
				name: string;
				provider: string;
				signedInAt: number; // seconds; a new Wiederherstellungscode needs a recent sign-in (#718)
				role?: import('$lib/server/users').Role; // #1527: on pages, from the backend (hooks.server.ts)
			};
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
	/** The app version, baked in by vite.config.ts from `git describe --tags`; null without a tag */
	const __APP_VERSION__: string | null;
}

export {};
