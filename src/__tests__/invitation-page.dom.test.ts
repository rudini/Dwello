import { describe, it, expect, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));

import InvitePage from '../routes/invite/+page.svelte';
import { byTestId, show } from './helpers/dom';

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
