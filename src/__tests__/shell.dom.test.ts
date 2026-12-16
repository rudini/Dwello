import { describe, it, expect, vi } from 'vitest';
import { flushSync } from 'svelte';
import Header from '$lib/ui/Header.svelte';
import MobileNav from '$lib/ui/MobileNav.svelte';
import Footer from '$lib/ui/Footer.svelte';
import { closeMobileNav, mobileNavOpen } from '$lib/stores/navigation';
import { leaveGuard, readDraft, writeDraft } from '$lib/wizard-draft';
import { byTestId, click, fakeBff, settle, show } from './helpers/dom';
import { baseLocale, overwriteGetLocale } from '$lib/paraglide/runtime';

// the page the shell is on; the footer marks a legal page (#656)
const at = vi.hoisted(() => ({ path: '/tenants', shells: new Set<(value: unknown) => void>() }));
vi.mock('$app/stores', () => ({
	page: {
		subscribe: (run: (value: unknown) => void) => (
			run({ url: new URL(at.path, 'http://localhost') }),
			at.shells.add(run),
			() => at.shells.delete(run)
		)
	}
}));
/** The landlord opens another page, the shell stays (a client-side navigation) */
function navigateTo(path: string) {
	at.path = path;
	at.shells.forEach((run) => run({ url: new URL(path, 'http://localhost') }));
	flushSync();
}
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
// the version a build without a tag lacks (#728); vitest.config.ts defines 1.4.0 for the others
const build = vi.hoisted(() => ({ version: '1.4.0' as string | null }));
vi.mock('$lib/app-version', () => ({
	get appVersion() {
		return build.version;
	}
}));

const user = {
	id: 'u1',
	sub: 'u1',
	name: 'Vera Verwalter',
	email: 'vera@example.ch'
};
// the window width the menu reacts to (#651); jsdom has no matchMedia
const wide = vi.hoisted(() => {
	const listeners = new Set<(event: Event) => void>();
	return {
		matches: false,
		listeners,
		set(matches: boolean) {
			this.matches = matches;
			listeners.forEach((listener) => listener(new Event('change')));
		}
	};
});
// only the md width of the main navigation (48rem, #740) answers, so a query for another width fails the test
vi.stubGlobal('matchMedia', (query: string) => ({
	get matches() {
		return wide.matches && query === '(min-width: 48rem)';
	},
	addEventListener: (_: string, listener: (event: Event) => void) => wide.listeners.add(listener),
	removeEventListener: (_: string, listener: (event: Event) => void) =>
		wide.listeners.delete(listener)
}));

const press = (key: string) => {
	document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
	flushSync();
};

describe('Kopfzeile', () => {
	it('zeigt den angemeldeten Namen und öffnet das Benutzermenü', () => {
		show(Header, { user });
		const button = byTestId('user-menu-button')!;
		expect(byTestId('user-name')!.textContent).toContain('Vera Verwalter');
		expect(button.getAttribute('aria-expanded')).toBe('false');
		click(button);
		expect(button.getAttribute('aria-expanded')).toBe('true');
		expect(byTestId('user-menu-settings')!.getAttribute('href')).toBe('/config');
		expect(byTestId('logout-button')!.textContent).toContain('Abmelden');
	});

	it('schliesst das Benutzermenü mit Escape und gibt den Fokus zurück', () => {
		show(Header, { user });
		const button = byTestId('user-menu-button')!;
		button.focus();
		click(button);
		byTestId('user-menu-settings')!.focus();
		press('Escape');
		expect(byTestId('user-menu-settings')).toBeNull();
		expect(document.activeElement).toBe(button);
	});

	// #656: arrow keys, Home and End like the language choice
	it('führt mit den Pfeiltasten, Pos1 und Ende durch das Benutzermenü', () => {
		show(Header, { user });
		byTestId('user-menu-button')!.focus();
		press('ArrowDown');
		expect(document.activeElement).toBe(byTestId('user-menu-settings'));
		press('ArrowDown');
		expect(document.activeElement).toBe(byTestId('logout-button'));
		press('ArrowDown');
		expect(document.activeElement).toBe(byTestId('user-menu-settings'));
		press('ArrowUp');
		expect(document.activeElement).toBe(byTestId('logout-button'));
		press('Home');
		expect(document.activeElement).toBe(byTestId('user-menu-settings'));
		press('End');
		expect(document.activeElement).toBe(byTestId('logout-button'));
	});

	// fallback review of #1132: from the closed button, the arrow up opens on the last entry
	it('öffnet das Benutzermenü mit der Pfeiltaste nach oben beim letzten Eintrag', () => {
		show(Header, { user });
		byTestId('user-menu-button')!.focus();
		press('ArrowUp');
		expect(document.activeElement).toBe(byTestId('logout-button'));
	});

	it('nennt das Benutzermenü und bietet eine Fläche von mindestens 48 Pixeln', () => {
		show(Header, { user });
		const button = byTestId('user-menu-button')!;
		expect(button.textContent).toContain('Benutzermenü');
		expect(button.className).toMatch(/(^| )min-w-12( |$)/);
		expect(button.className).toMatch(/(^| )min-h-12( |$)/);
	});

	it('schliesst das Benutzermenü, wenn der Fokus es verlässt', () => {
		show(Header, { user });
		const button = byTestId('user-menu-button')!;
		click(button);
		const outside = byTestId('header-logo')!;
		byTestId('logout-button')!.dispatchEvent(
			new FocusEvent('focusout', { bubbles: true, relatedTarget: outside })
		);
		flushSync();
		expect(byTestId('user-menu-settings')).toBeNull();
		expect(button.getAttribute('aria-expanded')).toBe('false');
	});

	it('löscht beim Abmelden die Entwürfe in diesem Browser', async () => {
		fakeBff();
		show(Header, { user });
		writeDraft(localStorage, 'contract', { tenantId: 't1' }, new Date());
		click('user-menu-button');
		click('logout-button');
		await settle();
		expect(readDraft(localStorage, 'contract')).toBeNull();
	});

	// the session of another user ran out without «Abmelden»: the next one does not find their drafts
	it('verwirft die Entwürfe eines anderen Benutzers, bevor eine Seite sie liest', () => {
		localStorage.clear();
		show(Header, { user: { ...user, sub: 'u2' } });
		writeDraft(localStorage, 'contract', { tenantId: 't1' }, new Date());
		show(Header, { user });
		expect(readDraft(localStorage, 'contract')).toBeNull();
	});

	// #1434 (decided by the product owner): a refused sign-out does not pretend the landlord is signed out
	it('bleibt auf der Seite und sagt, was zu tun ist, wenn Dwello die Abmeldung ablehnt', async () => {
		const { goto } = await import('$app/navigation');
		vi.mocked(goto).mockClear();
		fakeBff(() => [403, { error: { code: 'XSRF_ERROR', message: 'Invalid XSRF token' } }]);
		show(Header, { user });
		click('user-menu-button');
		click('logout-button');
		await settle();
		expect(goto).not.toHaveBeenCalled();
		expect(byTestId('logout-error')!.textContent).toContain(
			'Dwello konnte Sie nicht abmelden. Laden Sie die Seite neu und melden Sie sich noch einmal ab.'
		);
	});

	// persona review of #1434 (Marco, P-1): the message belongs to the page it was refused on
	it('nimmt den Hinweis auf die abgelehnte Abmeldung weg, sobald eine andere Seite offen ist', async () => {
		at.path = '/dashboard';
		fakeBff(() => [403, { error: { code: 'XSRF_ERROR', message: 'Invalid XSRF token' } }]);
		try {
			show(Header, { user });
			click('user-menu-button');
			click('logout-button');
			await settle();
			expect(byTestId('logout-error')).not.toBeNull();
			navigateTo('/buildings');
			expect(byTestId('logout-error')).toBeNull();
			navigateTo('/dashboard'); // back again: the refusal is over, the next «Abmelden» gets a new token
			expect(byTestId('logout-error')).toBeNull();
		} finally {
			at.path = '/tenants';
		}
	});

	// #668 (fallback review on #1150, decided by the product owner): a form with unsaved changes asks first
	it('meldet nicht ab, solange ein Formular mit ungespeicherten Änderungen weiter bearbeitet wird', async () => {
		const calls = fakeBff();
		leaveGuard.ask = () => Promise.resolve(false);
		try {
			show(Header, { user });
			writeDraft(localStorage, 'contract', { tenantId: 't1' }, new Date());
			click('user-menu-button');
			click('logout-button');
			await settle();
		} finally {
			leaveGuard.ask = undefined;
		}
		expect(calls).toEqual([]);
		expect(readDraft(localStorage, 'contract')).not.toBeNull();
	});

	it('führt über das Logo zur Übersicht', () => {
		show(Header, { user });
		const logo = byTestId('header-logo')!;
		expect(logo.getAttribute('href')).toBe('/dashboard');
		expect(logo.textContent).toContain('Dwello');
	});

	it('öffnet das Menü für kleine Bildschirme', () => {
		show(Header, { user });
		const menu = byTestId('mobile-menu-button')!;
		expect(menu.getAttribute('aria-label')).toBe('Menü öffnen');
		expect(menu.getAttribute('aria-expanded')).toBe('false');
		click(menu);
		let open = false;
		mobileNavOpen.subscribe((value) => (open = value))();
		expect(open).toBe(true);
		expect(menu.getAttribute('aria-expanded')).toBe('true');
		closeMobileNav();
	});
});

describe('Menü für kleine Bildschirme', () => {
	it('ist ein Dialog mit der Hauptnavigation, der sich mit Escape schliesst', () => {
		show(MobileNav, {});
		mobileNavOpen.set(true);
		flushSync();
		const drawer = document.querySelector('[role="dialog"]')!;
		expect(drawer.getAttribute('aria-modal')).toBe('true');
		expect(drawer.getAttribute('aria-label')).toBe('Hauptnavigation');
		expect(drawer.querySelectorAll('[data-testid="main-nav-link"]').length).toBeGreaterThan(5);
		expect(drawer.contains(document.activeElement)).toBe(true);
		press('Escape');
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	// #657: the language choice stands in the menu; Escape in its open list closes only the list, as in the header
	it('schliesst mit Escape in der offenen Sprachwahl nur die Liste', () => {
		show(MobileNav, {});
		mobileNavOpen.set(true);
		flushSync();
		click(byTestId('language-button')!);
		press('Escape');
		expect(byTestId('language-option')).toBeNull();
		expect(document.querySelector('[role="dialog"]')).not.toBeNull();
		closeMobileNav();
	});

	// #657: Tab goes from the language button to the next control, not to the hidden layer behind the open list
	it('führt mit Tab bei offener Sprachwahl nur durch sichtbare Bedienelemente', () => {
		show(MobileNav, {});
		mobileNavOpen.set(true);
		flushSync();
		click(byTestId('language-button')!);
		byTestId('language-button')!.focus();
		press('Tab');
		expect(document.activeElement?.getAttribute('aria-hidden')).toBeNull();
		closeMobileNav();
	});

	// #651: a screen reader's browse mode stays in the open menu; the scrim still closes it, toasts stay readable
	it('macht die Seite dahinter unerreichbar, solange es offen ist', () => {
		document.body.innerHTML =
			'<main data-testid="page-main"></main><div data-toast-region data-testid="toasts"></div><div id="shell"></div>';
		show(MobileNav, {}, document.getElementById('shell')!);
		mobileNavOpen.set(true);
		flushSync();
		const inert = () =>
			['page-main', 'toasts', 'mobile-nav-scrim'].filter((id) => byTestId(id)?.closest('[inert]'));
		expect(inert()).toEqual(['page-main']);
		expect(document.querySelector('[role="dialog"]')!.closest('[inert]')).toBeNull();
		closeMobileNav();
		flushSync();
		expect(document.querySelector('[inert]')).toBeNull();
	});

	// #651: a tablet turned to landscape hides the menu; the page behind it must not stay inert
	it('schliesst sich, wenn das Fenster so breit wird, dass die Hauptnavigation erscheint', () => {
		document.body.innerHTML = '<main data-testid="page-main"></main><div id="shell"></div>';
		show(MobileNav, {}, document.getElementById('shell')!);
		mobileNavOpen.set(true);
		flushSync();
		wide.set(true);
		flushSync();
		let open = true;
		mobileNavOpen.subscribe((value) => (open = value))();
		expect(open).toBe(false);
		expect(document.querySelector('[inert]')).toBeNull();
		wide.set(false);
	});
});

describe('Fusszeile', () => {
	it('führt zu Datenschutz und Nutzungsbedingungen', () => {
		show(Footer, {});
		const links = [...document.querySelectorAll('[data-testid="footer-link"]')].map((link) =>
			link.getAttribute('href')
		);
		expect(links).toEqual(['/privacy', '/terms']);
	});

	it.each(['/privacy', '/terms'])('markiert %s als aktuelle Seite, wenn sie offen ist', (path) => {
		at.path = path;
		try {
			show(Footer, {});
			const marked = [
				...document.querySelectorAll('[data-testid="footer-link"][aria-current="page"]')
			];
			expect(marked.map((link) => link.getAttribute('href'))).toEqual([path]);
		} finally {
			at.path = '/tenants';
		}
	});

	it('zeigt die Version der App', () => {
		show(Footer, {});
		expect(byTestId('footer-version')!.textContent).toBe('Version 1.4.0');
	});

	// #728: a build without a tag (vite.config.ts) knows no version
	it.each([
		['de', 'Version unbekannt'],
		['fr', 'Version inconnue'],
		['it', 'Versione sconosciuta'],
		['en', 'Version unknown']
	] as const)(
		'sagt auf %s, dass die Version unbekannt ist, wenn der Build keine kennt',
		(locale, text) => {
			build.version = null;
			overwriteGetLocale(() => locale);
			try {
				show(Footer, {});
				expect(byTestId('footer-version')!.textContent).toBe(text);
			} finally {
				build.version = '1.4.0';
				overwriteGetLocale(() => baseLocale);
			}
		}
	);

	// #676: a long development version (0.12.0+123-gabcdef1) wrapped inside the number on a 390 px phone
	it('bricht die Version nicht um', () => {
		show(Footer, {});
		expect(byTestId('footer-version')!.classList).toContain('whitespace-nowrap');
	});

	it('lässt den Trennpunkt vor der Version nicht vorlesen', () => {
		show(Footer, {});
		expect(document.querySelector('footer p [aria-hidden="true"]')?.textContent).toBe('·');
	});
});
