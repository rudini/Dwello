// Opens the running Dwello (http://localhost:3300, demo data) in a signed-in Chromium, as a real user would see it.
// Usage (from any directory): import { open, shot } from '<this file>';
//   const { page, close } = await open({ viewport: 'mobile' | 'desktop', zoom: 1.5 });
//   await page.goto('/dashboard'); await shot(page, '/tmp/persona-x/01-start.png'); await close();
/* global TextEncoder, URL, crypto, process -- Node 20 globals */
import { existsSync, readFileSync } from 'fs';
import { createRequire } from 'module';
// Resolved from this file, so it works wherever the repo is checked out; import it in place, do not copy it.
const require = createRequire(new URL('../../../package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const { SignJWT } = require('jose');

const BASE = 'http://localhost:3300';
const SECRET = 'persona-secret-key-at-least-32-characters-long';
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

// The role persona-stack.sh --role gave the persona's account, and a person's name to match (#1607); none: Vera Verwalter
const NAMES = { administrator: 'Ada Administrator', manager: 'Vera Verwalter', viewer: 'Bea Betrachter' };
const ROLE_FILE = '/tmp/persona-app/persona-role';
const stackRole = () => (existsSync(ROLE_FILE) ? readFileSync(ROLE_FILE, 'utf8').trim() : undefined);

// The session cookie of the persona stack's Liegenschaftsverwalter (also docs/marketing-video/rec.mjs)
export const sessionToken = (role = stackRole()) =>
	new SignJWT({ email: 'verwalter@example.com', name: NAMES[role] ?? NAMES.manager, provider: 'google' })
		.setProtectedHeader({ alg: 'HS256' })
		.setSubject('persona')
		.setIssuer('dwello')
		.setAudience('dwello-app')
		.setIssuedAt()
		.setExpirationTime('8h')
		.sign(new TextEncoder().encode(SECRET));

export async function open({ viewport = 'desktop', zoom = 1, keyboardOnly = false } = {}) {
	const token = await sessionToken();
	// without a UTF-8 locale Chromium names a download with a non-ASCII name «download» (#496, #1122)
	const browser = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' } });
	const context = await browser.newContext({
		baseURL: BASE,
		// Browser zoom (e.g. 1.5 = 150 %): the page gets a smaller CSS width, drawn larger
		viewport: { width: Math.round(sizes[viewport].width / zoom), height: Math.round(sizes[viewport].height / zoom) },
		deviceScaleFactor: zoom,
		locale: 'de-CH',
		isMobile: viewport === 'mobile',
		hasTouch: viewport === 'mobile'
	});
	await context.addCookies([
		{ name: 'dwello_session', value: token, url: BASE },
		{ name: 'dwello_xsrf', value: crypto.randomUUID(), url: BASE }
	]);
	const page = await context.newPage();
	return { page, keyboardOnly, close: () => browser.close() };
}

// Full-page screenshot; returns the path so it can be listed in the report
export async function shot(page, path) {
	await page.screenshot({ path, fullPage: true });
	return path;
}

// What a screen reader would announce: the accessibility tree as text
export async function readOut(page) {
	return page.locator('body').ariaSnapshot();
}
