import { expect, type BrowserContext, type Locator } from '@playwright/test';
import type { Activity, Actor } from './actor';
import { BrowseTheWeb } from './abilities';
import type { Target } from './target';

// The Playwright layer under the tasks: the only place, with targets/, that drives the page

const pageOf = (actor: Actor) => actor.abilityTo(BrowseTheWeb).page;
const locate = (actor: Actor, target: Target) => target.locate(pageOf(actor));
const on = (target: Target, act: (element: Locator) => Promise<unknown>): Activity => (actor) => act(locate(actor, target));

// SSR pages only react to input once hydrated; hydration resets fields changed before it (seen on WebKit in CI)
// A page that does not hydrate names why: the browser console joins the timeout (#750)
const hydrated = (actor: Actor) =>
	pageOf(actor)
		.locator('body[data-hydrated]')
		.waitFor({ state: 'attached' })
		.catch((error: Error) => {
			// a new error: Playwright's report shows the stack, fixed before a message added to it
			const logged = actor.abilityTo(BrowseTheWeb).console.join('\n') || '(empty)';
			throw new Error(`${error.message}\nBrowser console:\n${logged}`, { cause: error });
		});
const SCRIPTS_HELD_BACK = 'scripts held back';

export const Navigate = {
	to: (path: string): Activity => async (actor) => {
		await pageOf(actor).goto(path);
		await hydrated(actor);
	},
	// An address outside the app (a stand-in's control), which never hydrates
	outsideApp: (url: string): Activity => async (actor) => {
		await pageOf(actor).goto(url);
	},
	reload: (async (actor) => {
		await pageOf(actor).reload();
		await hydrated(actor);
	}) as Activity,
	// The page's client JS held back, so it stays server-rendered (not hydrated) until `releaseScripts`: what a user
	// sees on a slow connection
	toWithScriptsHeldBack: (path: string): Activity => async (actor) => {
		let release!: () => void;
		const released = new Promise<void>((resolve) => (release = resolve));
		await pageOf(actor).route('**/*', async (route) => {
			if (route.request().resourceType() === 'script') await released;
			await route.continue();
		});
		actor.remember(SCRIPTS_HELD_BACK, release);
		await pageOf(actor).goto(path, { waitUntil: 'commit' });
	},
	releaseScripts: (async (actor) => {
		actor.recall<() => void>(SCRIPTS_HELD_BACK)();
		await hydrated(actor);
	}) as Activity
};

export const Click = {
	// Scrolled into view first: in Firefox a click right after filling a field below the fold missed its target about
	// once in a hundred (#1046: 7 of 600 without, 0 of 600 with this)
	on: (target: Target) =>
		on(target, async (element) => {
			await element.scrollIntoViewIfNeeded();
			await element.click();
		}),
	// #1261: a mouse click reaches a control marked aria-disabled; Playwright would wait for it to become enabled
	onUnavailable: (target: Target) => on(target, (element) => element.click({ force: true })),
	// A click that loads the page anew (e.g. the language selection); waits until it is hydrated again
	toReload: (target: Target): Activity => async (actor) => {
		await Promise.all([pageOf(actor).waitForEvent('load'), locate(actor, target).click()]);
		await hydrated(actor);
	}
};

export const Enter = {
	theValue: (value: string) => ({
		into: (target: Target) => on(target, (element) => element.fill(value)),
		intoEach: (target: Target) =>
			on(target, async (elements) => {
				for (const element of await elements.all()) await element.fill(value);
			})
	}),
	/** Empties the field and types key by key, as a user does: for fields that react to each key */
	keyByKey: (text: string) => {
		const type = (leave: boolean) => (target: Target) =>
			on(target, async (field) => {
				await field.fill('');
				await field.pressSequentially(text);
				if (leave) await field.blur();
			});
		return { into: type(false), intoAndLeave: type(true) };
	}
};

/** Types on where the focus is, as a user goes on typing without clicking a field first (#1200) */
export const TypeOn = (text: string): Activity => (actor) => pageOf(actor).keyboard.type(text);

/** Types a date the Swiss way (TT.MM.JJJJ) into a date field; scenarios keep JJJJ-MM-TT, or '' to empty the field */
export const EnterDate = {
	of: (isoDate: string) => ({
		into: (target: Target) =>
			on(target, async (field) => {
				const [year, month, day] = isoDate.split('-');
				const text = isoDate ? `${day}.${month}.${year}` : '';
				await field.fill('');
				await field.pressSequentially(text, { delay: 20 }); // key by key, as a user types it
				await expect(field).toHaveValue(text); // every key arrived, before the field is left
				await field.blur();
			})
	})
};

type Option = Parameters<Locator['selectOption']>[0];
export const Select = {
	option: (option: Option) => ({ from: (target: Target) => on(target, (element) => element.selectOption(option)) })
};

export const Scroll = {
	to: (target: Target) => on(target, (element) => element.scrollIntoViewIfNeeded()),
	/** the part at the bottom edge of the window, as after scrolling down to it (#1081); 2 px inside, so that Firefox,
	 * which may leave it a fraction of a pixel outside, does not scroll it in on the click (#1096) */
	toBottomEdge: (target: Target) =>
		on(target, (element) => element.evaluate((part) => (part.scrollIntoView({ block: 'end' }), scrollBy(0, 2)))),
	/** the part at the top of the window, as when the landlord has just scrolled down to it (#659) */
	toTop: (target: Target) => on(target, (element) => element.evaluate((part) => part.scrollIntoView({ block: 'start' }))),
	/** the part in the middle of the window, clear of a confirmation that may cover the bottom (#1096) */
	toMiddle: (target: Target) => on(target, (element) => element.evaluate((part) => part.scrollIntoView({ block: 'center' }))),
	/** from now on, notes how far the page moves from where it stands (#1096): `ThePage.movedUntilGone` */
	watch: ((actor) =>
		pageOf(actor).evaluate(() => {
			const from = scrollY;
			const seen = Object.assign(window, { dwelloMoved: 0 });
			addEventListener('scroll', () => (seen.dwelloMoved = Math.max(seen.dwelloMoved, Math.abs(scrollY - from))));
		})) as Activity
};
export const Check = { the: (target: Target) => on(target, (element) => element.check()) };
export const Uncheck = { the: (target: Target) => on(target, (element) => element.uncheck()) };
export const Press = {
	theKey: (key: string) => ({ on: (target: Target) => on(target, (element) => element.press(key)) })
};
export const Upload = {
	theFile: (file: Parameters<Locator['setInputFiles']>[0]) => ({
		into: (target: Target) => on(target, (element) => element.setInputFiles(file))
	})
};

export const Wait = {
	/** until the target is shown: a state reached before the next step looks; a slow state names its own timeout */
	until: (target: Target, timeout?: number) => on(target, (element) => element.first().waitFor({ timeout })),
	/** until the target is gone, e.g. the update once the page loads again (#1453) */
	untilGone: (target: Target, timeout?: number) => on(target, (element) => element.first().waitFor({ state: 'hidden', timeout })),
	/** until a field shows the value, e.g. a suggestion that arrives after the page */
	forValue: (target: Target, value: string) => on(target, (element) => expect(element).toHaveValue(value)),
	/** until the target finds exactly that many elements */
	forCount: (target: Target, count: number) => on(target, (elements) => expect(elements).toHaveCount(count)),
	forUrl: (matches: (url: URL) => boolean): Activity => (actor) => pageOf(actor).waitForURL(matches),
	/** a fixed time, for what must still hold after it, e.g. a message that must not leave by itself (#669) */
	forSeconds: (seconds: number): Activity => (actor) => pageOf(actor).waitForTimeout(seconds * 1000)
};
/** Opens every `<details>` the target finds, e.g. each «Mehr dazu» of a page (#1627) */
export const Unfold = {
	all: (target: Target) =>
		on(target, (elements) => elements.evaluateAll((all) => all.forEach((one) => ((one as HTMLDetailsElement).open = true))))
};
export const Focus = { on: (target: Target) => on(target, (element) => element.focus()) };

/** Clicks a link that downloads a file and keeps the download for `DownloadedFile` */
export const DownloadFrom = (target: Target): Activity => async (actor) => {
	const download = pageOf(actor).waitForEvent('download');
	await locate(actor, target).click();
	actor.remember(DOWNLOAD, await download);
};
export const DOWNLOAD = 'download';

/**
 * Follows a link that shows a file in a new tab, as that tab would load it (the page's cookies), and keeps the file for
 * `OpenedFile`; headless Chromium shows no PDF in a tab, so the link is followed by a request instead of a click. A file
 * the page holds itself (a `blob:` address, e.g. one chosen for upload) is read in the page, with the type it is shown as
 */
export const OpenInNewTab = (target: Target): Activity => async (actor) => {
	const page = pageOf(actor);
	const link = locate(actor, target);
	const newTab = (await link.getAttribute('target')) === '_blank';
	const href = (await link.getAttribute('href'))!;
	if (href.startsWith('blob:')) {
		const { type, bytes } = await page.evaluate(async (url) => {
			const blob = await (await fetch(url)).blob();
			return { type: blob.type, bytes: [...new Uint8Array(await blob.arrayBuffer())] };
		}, href);
		return actor.remember(OPENED, { newTab, disposition: `inline; type=${type}`, content: Buffer.from(bytes) });
	}
	const url = new URL(href, page.url()).toString();
	const response = await page.context().request.get(url);
	actor.remember(OPENED, { newTab, url, disposition: response.headers()['content-disposition'] ?? '', content: await response.body() });
};
export const OPENED = 'opened';

/** Notices the next request the browser sends to a matching URL, for `RequestedUrl` under the same key */
export const NoticeRequest = (url: RegExp, key: string): Activity => async (actor) => {
	void pageOf(actor)
		.waitForRequest(url)
		.then((request) => actor.remember(key, request.url()))
		.catch(() => {}); // no such request: `RequestedUrl` answers null
};

/**
 * Answers the browser's requests to `path` with these query values with an error status: only to reach a state a
 * failing request produces, never with invented data (docs/test-pyramid.md). Set before the page that sends them.
 */
const requestsTo = (path: string, query: Record<string, string>) => (url: URL) =>
	url.pathname === path && Object.entries(query).every(([key, value]) => url.searchParams.get(key) === value);
export const FailRequests = {
	to: (path: string, query: Record<string, string>): Activity => (actor) =>
		pageOf(actor).route(requestsTo(path, query), (route) => route.fulfill({ status: 500 })),
	/** Every request whose path matches, whatever its query (a record's id in the path) */
	toPathsMatching: (pattern: RegExp): Activity => (actor) =>
		pageOf(actor).route((url) => pattern.test(url.pathname), (route) => route.fulfill({ status: 500 })),
	/** The requests answer again as the system does */
	noLonger: (async (actor) => pageOf(actor).unrouteAll()) as Activity
};

// The requests get no answer while the scenario looks, e.g. at a busy button; nothing reaches the server
export const HoldRequests = {
	to: (path: string, query: Record<string, string>): Activity => (actor) =>
		pageOf(actor).route(requestsTo(path, query), () => new Promise<void>(() => {}))
};

export const Cookies = {
	add: (cookies: Parameters<BrowserContext['addCookies']>[0]): Activity => (actor) =>
		pageOf(actor).context().addCookies(cookies),
	clear: (async (actor) => pageOf(actor).context().clearCookies()) as Activity,
	/** Only the session: the language chosen stays (cookies do not tell ports apart) */
	signOut: (async (actor) => pageOf(actor).context().clearCookies({ name: 'dwello_session' })) as Activity,
	/** Only the XSRF token: the session stays (#1434) */
	loseXsrf: (async (actor) => pageOf(actor).context().clearCookies({ name: 'dwello_xsrf' })) as Activity
};

export const Browser = {
	// What the server reads (Accept-Language) and what the page's own scripts read (navigator.languages). A
	// changed request, not an extra header: Chromium sends the context's locale (playwright.config.ts) over that
	preferLanguages: (acceptLanguage: string): Activity => async (actor) => {
		const languages = acceptLanguage.split(',').map((language) => language.split(';')[0]);
		await pageOf(actor).route('**/*', (route) =>
			route.fallback({ headers: { ...route.request().headers(), 'accept-language': acceptLanguage } })
		);
		await pageOf(actor).addInitScript((list) => Object.defineProperty(navigator, 'languages', { get: () => list, configurable: true }), languages);
	},
	// The browser's back button; it returns once the URL changed, the next question waits for the page
	back: ((actor) => pageOf(actor).goBack().then(() => undefined)) as Activity,
	resizeTo: (size: { width: number; height: number }): Activity => (actor) => pageOf(actor).setViewportSize(size),
	useColorScheme: (colorScheme: 'light' | 'dark'): Activity => (actor) =>
		pageOf(actor).emulateMedia({ colorScheme, reducedMotion: 'reduce' }),
	// No draft from an earlier visit; nothing to clear before the first page
	clearLocalStorage: (async (actor) => pageOf(actor).evaluate(() => localStorage.clear()).catch(() => {})) as Activity,
	// What an earlier visit left in the browser, e.g. a wizard draft naming records deleted since
	keepInLocalStorage: (entries: Record<string, string>): Activity => (actor) =>
		pageOf(actor).evaluate((kept) => Object.entries(kept).forEach(([k, v]) => localStorage.setItem(k, v)), entries)
};

/** Posts a form action of the page without its UI, as from a tab that still shows an older state */
export const PostFormAction = (action: string, fields: Record<string, string> = {}): Activity => (actor) =>
	pageOf(actor).evaluate(
		({ action, fields }) => {
			const form = Object.assign(document.createElement('form'), { method: 'POST', action });
			for (const [name, value] of Object.entries(fields))
				form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
			document.body.append(form);
			form.submit();
		},
		{ action, fields }
	);

// #1173: what a screen reader announces from now on, for `Announcements`: the text added to a live region (all of
// it in an atomic region), as the page changes it; a removal is not read out
export const ListenToAnnouncements = (async (actor) =>
	pageOf(actor).evaluate(() => {
		const heard: string[] = [];
		Object.assign(window, { announced: heard });
		const live = '[aria-live], [role="status"], [role="alert"], [role="log"]';
		const said = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim();
		new MutationObserver((records) => {
			for (const { target, type, addedNodes } of records) {
				const region = (target instanceof Element ? target : target.parentElement)?.closest(live);
				if (!region || region.getAttribute('aria-live') === 'off') continue;
				const atomic = region.getAttribute('aria-atomic') === 'true';
				const added = type === 'characterData' ? [target] : [...addedNodes];
				const text = said(atomic && added.length ? region.textContent : added.map((node) => node.textContent).join(' '));
				if (text) heard.push(text);
			}
		}).observe(document.body, { childList: true, subtree: true, characterData: true });
	})) as Activity;

/** #1528: a change sent from the signed-in page straight to the web app's API, as a program in the browser could;
 * the answer's status and code are kept for `ApiAnswer` */
export const SendToTheApi = (method: string, path: string, body: object): Activity => async (actor) =>
	actor.remember(
		API_ANSWER,
		await pageOf(actor).evaluate(
			async ({ method, path, body }) => {
				const xsrf = document.cookie.match(/(?:^|; )dwello_xsrf=([^;]*)/)?.[1] ?? '';
				const response = await fetch(path, {
					method,
					headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(xsrf) },
					body: JSON.stringify(body)
				});
				const answer = (await response.json().catch(() => ({}))) as { code?: string };
				return { status: response.status, code: answer.code ?? null };
			},
			{ method, path, body }
		)
	);
export const API_ANSWER = 'api answer';
