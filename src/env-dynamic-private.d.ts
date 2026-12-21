// SvelteKit 3 still resolves the deprecated $env/dynamic/private (as $app/env/private), but no longer types it (#1493)
declare module '$env/dynamic/private' {
	export const env: Record<string, string | undefined>;
}
