// The server's environment, read when used: `node build` starts with it, dev gets .env through vite.config.ts.
// SvelteKit 3 maps $env/dynamic/private to $app/env/private, which holds declared variables only (#1493)
export const env: Record<string, string | undefined> = process.env;
