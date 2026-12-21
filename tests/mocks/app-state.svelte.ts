/**
 * $app/state for unit tests (vitest.config.ts): the page and navigation a test sets, reactive like SvelteKit's own (#1493)
 */
type Page = { url: URL; status: number; error: { message: string } | null; params: Record<string, string> };

export const page: Page = $state({ url: new URL('http://localhost/'), status: 200, error: null, params: {} });
export const navigating: { to: { url: URL } | null } = $state({ to: null });
export const updated = { current: false, check: async () => false };
