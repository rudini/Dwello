import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';

// the forms' enhance callbacks, started as SvelteKit starts them when a form is sent
type After = (opts: {
	update: (options?: { reset: boolean }) => Promise<void>;
	result: { type: string };
}) => Promise<void>;
type Submit = (opts: { cancel: () => void; submitter: HTMLElement | null }) => After | void;
const submits = new Map<HTMLFormElement, Submit>();
vi.mock('$app/forms', () => ({
	enhance: (form: HTMLFormElement, submit?: Submit) => {
		submits.set(form, submit ?? (() => {}));
		return { destroy() {} };
	}
}));

import UsersPage from '../routes/config/users/+page.svelte';
import InvitePage from '../routes/invite/+page.svelte';
import { byTestId, show } from './helpers/dom';
import { reactiveProps } from './helpers/reactive-props.svelte';

const SELF = 'admin@example.ch';
const users = [
	{ id: 'u-self', email: SELF, role: 'administrator', active: true },
	{ id: 'u-anna', email: 'anna@example.ch', role: 'manager', active: true },
	{ id: 'u-old', email: 'alt@example.ch', role: 'manager', active: false },
	{ id: 'u-bea', email: 'bea@example.ch', role: 'administrator', active: true }
];
const row = (email: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-testid="user-row"]')].find((one) =>
		one.textContent!.includes(email)
	)!;
const inRow = (email: string, testid: string) =>
	row(email).querySelector<HTMLElement>(`[data-testid="${testid}"]`);

/** Sends the form of the pressed button as SvelteKit does: the reset of `update` puts the focus on the page */
async function send(button: HTMLElement, result = { type: 'success' }) {
	let cancelled = false;
	const after = submits.get(button.closest('form')!)!({
		cancel: () => (cancelled = true),
		submitter: button
	});
	const update = vi.fn(async (options?: { reset: boolean }) => {
		if (options?.reset !== false) button.closest('form')!.reset();
		document.body.focus();
	});
	if (after) await after({ update, result });
	flushSync();
	return { cancelled, update };
}

let props: { data: object; form: object | null };

// #1527: pins the page as the feature review left it (personas Helga, Marco, Sven; Fachreview 1527-2)
describe('Seite «Benutzer» (DOM)', () => {
	// only here: the invitation page's tests below mount their page alone (code review 1527-6 C-19)
	beforeEach(() => {
		submits.clear();
		props = reactiveProps({
			data: { users, self: SELF, lastAdministrator: false, google: true },
			form: null
		});
		show(UsersPage, props as never);
	});

	it('führt jeden Benutzer mit Rolle und Status', () => {
		expect(inRow('anna@example.ch', 'user-role')!.textContent).toBe('Verwalter');
		expect(inRow('alt@example.ch', 'user-status')!.textContent).toBe('deaktiviert');
		expect(inRow(SELF, 'user-role')!.textContent).toBe('Administrator');
	});

	// #1688 (Fachreview 1688-1, -2): the signed-in person finds their row; the help names Google only where it is offered
	it('kennzeichnet nur die eigene Zeile mit «Das sind Sie»', () => {
		expect(inRow(SELF, 'user-self')!.textContent).toBe('Das sind Sie');
		expect(
			users.filter(({ email }) => email !== SELF).map(({ email }) => inRow(email, 'user-self'))
		).toEqual([null, null, null]);
	});

	it('erklärt bei der E-Mail-Adresse die Anmeldung mit Google, wenn Dwello sie anbietet', () => {
		expect(byTestId('users-email-help')!.textContent!.trim()).toBe(
			'Die Person meldet sich unter dieser Adresse mit dem Passwort an, das sie über den Einladungslink festlegt. Mit Google kann sie sich erst anmelden, wenn sie hier hinzugefügt ist. Ausserdem muss der Betreiber Ihrer Dwello-Installation ihre Adresse dafür zugelassen haben. Fehlt diese Zulassung, meldet sie sich mit dem Passwort an.'
		);
	});

	it('nennt bei der E-Mail-Adresse ohne Google nur die Anmeldung mit dem Passwort', () => {
		props.data = { ...props.data, google: false };
		flushSync();
		expect(byTestId('users-email-help')!.textContent!.trim()).toBe(
			'Die Person meldet sich unter dieser Adresse mit dem Passwort an, das sie über den Einladungslink festlegt.'
		);
	});

	it('bietet einen neuen Einladungslink nur aktiven Benutzern an, das Entfernen nur deaktivierten', () => {
		expect(inRow('anna@example.ch', 'user-new-link')).not.toBeNull();
		expect(inRow('anna@example.ch', 'user-remove')).toBeNull();
		expect(inRow('alt@example.ch', 'user-new-link')).toBeNull();
		expect(inRow('alt@example.ch', 'user-remove')).not.toBeNull();
	});

	it('fragt vor dem Entfernen mit der Adresse des Benutzers', () => {
		inRow('alt@example.ch', 'user-remove')!.click();
		flushSync();
		expect(byTestId('users-confirm-message')!.textContent).toContain(
			'alt@example.ch wird aus der Liste der Benutzer entfernt'
		);
	});

	it('gibt die eigene Rolle Administrator erst nach einer Bestätigung ab', async () => {
		const choice = inRow(SELF, 'user-role-select') as HTMLSelectElement;
		choice.value = 'manager';
		choice.dispatchEvent(new Event('change'));
		flushSync();
		const { cancelled } = await send(inRow(SELF, 'user-change-role')!);
		expect(cancelled).toBe(true);
		expect(byTestId('users-confirm-message')!.textContent).toContain(
			'Geben Sie sich die Rolle «Verwalter»'
		);
	});

	it('fragt vor dem Deaktivieren des eigenen Zugangs', async () => {
		const { cancelled } = await send(inRow(SELF, 'user-toggle-active')!);
		expect(cancelled).toBe(true);
		expect(document.querySelector('[role=dialog]')).not.toBeNull();
	});

	// #1685 (Fachreview 1685 V-1): the links and keys of an Administrator end with the role, for good
	const GRANTS =
		'Einladungslinks und Zugangsschlüssel für KI-Programme, die bea@example.ch erstellt hat, gelten danach nicht mehr. Das lässt sich nicht rückgängig machen, auch wenn bea@example.ch später wieder Administrator ist. Braucht jemand noch einen davon, erstellen Sie einen neuen.';

	it('fragt vor dem Deaktivieren eines anderen Administrators mit der Folge', async () => {
		const { cancelled } = await send(inRow('bea@example.ch', 'user-toggle-active')!);
		expect(cancelled).toBe(true);
		expect(byTestId('users-confirm-message')!.textContent!.trim()).toBe(GRANTS);
	});

	it('fragt, bevor ein anderer Administrator die Rolle Betrachter erhält', async () => {
		const choice = inRow('bea@example.ch', 'user-role-select') as HTMLSelectElement;
		choice.value = 'viewer';
		choice.dispatchEvent(new Event('change'));
		flushSync();
		const { cancelled } = await send(inRow('bea@example.ch', 'user-change-role')!);
		expect(cancelled).toBe(true);
		expect(byTestId('users-confirm-message')!.textContent!.trim()).toBe(GRANTS);
	});

	it('deaktiviert einen Verwalter ohne Rückfrage', async () => {
		const { cancelled } = await send(inRow('anna@example.ch', 'user-toggle-active')!);
		expect(cancelled).toBe(false);
	});

	it('nennt beim eigenen Zugang auch das Ende der eigenen Links und Schlüssel', async () => {
		await send(inRow(SELF, 'user-toggle-active')!);
		expect(byTestId('users-confirm-grants')!.textContent!.trim()).toBe(
			'Einladungslinks und Zugangsschlüssel für KI-Programme, die Sie erstellt haben, gelten danach nicht mehr. Das lässt sich nicht rückgängig machen, auch wenn Sie später wieder Administrator sind.'
		);
	});

	it('lässt nach dem Ändern einer Rolle den Fokus auf dem Knopf und die Auswahl auf der neuen Rolle', async () => {
		const choice = inRow('anna@example.ch', 'user-role-select') as HTMLSelectElement;
		choice.value = 'administrator';
		choice.dispatchEvent(new Event('change'));
		flushSync();
		const button = inRow('anna@example.ch', 'user-change-role')!;
		await send(button);
		expect(document.activeElement).toBe(button);
		expect(choice.value).toBe('administrator');
	});

	it('zeigt den neuen Einladungslink und gibt seinem Titel den Fokus', async () => {
		props.form = {
			link: { email: 'anna@example.ch', url: 'https://dwello.test/invite?token=abc' }
		};
		flushSync();
		await send(inRow('anna@example.ch', 'user-new-link')!);
		expect(byTestId('users-link-value')!.textContent!.trim()).toBe(
			'https://dwello.test/invite?token=abc'
		);
		expect(document.activeElement).toBe(byTestId('users-link-title'));
	});

	it('leert nach dem Hinzufügen die Adresse und wählt wieder «Verwalter»', async () => {
		const email = byTestId<HTMLInputElement>('users-email-input')!;
		email.value = 'neu@example.ch';
		email.dispatchEvent(new Event('input'));
		byTestId<HTMLInputElement>('users-role-administrator')!.click();
		flushSync();
		await send(byTestId('users-add-button')!);
		expect(email.value).toBe('');
		expect(byTestId<HTMLInputElement>('users-role-manager')!.checked).toBe(true);
	});

	it('behält nach einem abgelehnten Hinzufügen die Eingabe', async () => {
		const email = byTestId<HTMLInputElement>('users-email-input')!;
		email.value = 'neu@example.ch';
		email.dispatchEvent(new Event('input'));
		flushSync();
		await send(byTestId('users-add-button')!, { type: 'failure' });
		expect(email.value).toBe('neu@example.ch');
	});
});

// #1527: pins the page of an Einladungslink as the feature review left it (personas Anna, Dr. Weber)
describe('Seite des Einladungslinks (DOM)', () => {
	it('nennt die Adresse und bietet das Festlegen des Passworts an', () => {
		show(InvitePage, { data: { email: 'anna@example.ch' }, form: null } as never);
		expect(document.body.textContent).toContain('anna@example.ch');
		expect(byTestId('invite-password-input')).not.toBeNull();
		expect(byTestId('invite-repeat-input')).not.toBeNull();
		expect(byTestId('invite-sign-in')).toBeNull();
	});

	it('zeigt eine Ablehnung über dem Formular', () => {
		show(InvitePage, {
			data: { email: 'anna@example.ch' },
			form: { error: 'Die Passwörter stimmen nicht überein.' }
		} as never);
		expect(byTestId('invite-error')!.textContent).toContain(
			'Die Passwörter stimmen nicht überein.'
		);
		expect(byTestId('invite-submit')).not.toBeNull();
	});

	it('führt von einem ungültigen Link zur Anmeldung statt zum Formular', () => {
		show(InvitePage, { data: { invalid: 'Dieser Link gilt nicht mehr.' }, form: null } as never);
		expect(byTestId('invite-invalid')!.textContent).toContain('Dieser Link gilt nicht mehr.');
		expect(byTestId('invite-sign-in')!.getAttribute('href')).toBe('/login');
		expect(byTestId('invite-password-input')).toBeNull();
	});
});
