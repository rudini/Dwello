import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// SvelteKit 3 reads its options from the sveltekit() plugin (vite.config.ts, vitest.config.ts), no longer svelte.config.js (#1493)
export const kitConfig = {
	preprocess: vitePreprocess(),
	// BUILD_DIR: persona-stack.sh builds into its own directory, so an E2E run can build and serve build/ meanwhile
	adapter: adapter({ out: process.env.BUILD_DIR ?? 'build' }),
	outDir: process.env.BUILD_DIR ? '.svelte-kit/persona' : '.svelte-kit',
	// deprecated in SvelteKit 3 in favour of #lib subpath imports; kept until every import moves
	alias: { $lib: 'src/lib' },
	// #721: only Dwello's own scripts run; SvelteKit adds a nonce (hash when prerendered) to its own inline script.
	// Styles stay inline-capable: Svelte writes style attributes and the <style> of transitions at runtime.
	csp: {
		mode: 'auto' as const,
		directives: {
			'default-src': ['self'],
			'script-src': ['self'],
			'style-src': ['self', 'unsafe-inline'],
			'img-src': ['self', 'data:', 'blob:'],
			// blob:: the acceptance test reads a file chosen for upload in the page (OpenInNewTab in
			// tests/e2e/screenplay/interactions.ts), as headless Chromium shows no PDF in a tab; the app itself only links to it
			'connect-src': ['self', 'blob:'],
			'object-src': ['none'],
			'base-uri': ['self'],
			'form-action': ['self'],
			'frame-ancestors': ['none']
		}
	}
} satisfies Parameters<typeof import('@sveltejs/kit/vite').sveltekit>[0];
