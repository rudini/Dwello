import { afterEach, describe, expect, it } from 'vitest';
import { baseLocale, overwriteGetLocale } from '$lib/paraglide/runtime';
import PrivacyPage from '../routes/privacy/+page.svelte';
import { show } from './helpers/dom';
import { m } from '$lib/paraglide/messages';

afterEach(() => overwriteGetLocale(() => baseLocale));

const page = (locale: 'fr' | 'it' | 'en') => {
	overwriteGetLocale(() => locale);
	show(PrivacyPage, { data: { recipient: null, providers: ['Google'] } } as never);
	return document.body.textContent ?? '';
};

describe('Datenschutzerklärung auf Französisch, Italienisch und Englisch', () => {
	it('setzt französische Guillemets mit geschütztem Leerzeichen und spricht niemanden mit Geschlecht an', () => {
		const text = page('fr');
		expect(text).toContain('« dwello_session »');
		expect(text).not.toContain('vous garde connecté');
	});

	it('setzt auch im Abschnitt der öffentlichen Demo geschützte Leerzeichen in die Guillemets', () => {
		overwriteGetLocale(() => 'fr');
		show(PrivacyPage, { data: { recipient: null, providers: ['Google'], demo: true } } as never);
		expect(document.body.textContent).toContain('(voir «\u00a0Connexion\u00a0»)');
	});

	// The building map is gone (#129), so CARTO receives nothing
	it('nennt CARTO in keiner Sprache', () => {
		for (const locale of ['fr', 'it', 'en'] as const) expect(page(locale)).not.toContain('CARTO');
	});

	it('verwendet die festgelegten italienischen Begriffe für Gebäude', () => {
		const text = page('it');
		expect(text).toContain('immobile');
		expect(text).not.toMatch(/stabile|\bcarta\b/);
		expect(text).not.toContain('La mantiene connessa');
		expect(text).toContain('quando Lei sceglie il link');
		expect(text).toContain('durante la registrazione di un immobile');
	});

	// «proposer si» ist kein Französisch, «proponga se» kein gutes Italienisch (#176, E-22, F-21)
	it('sagt idiomatisch, dass die KI angibt, ob die Kosten umlagefähig sind', () => {
		for (const [locale, text] of [
			['fr', 'pour que l’IA indique si ses frais sont répercutables'],
			['it', 'affinché l’IA indichi se i relativi costi sono addebitabili']
		] as const) {
			overwriteGetLocale(() => locale);
			show(PrivacyPage, {
				data: { recipient: { provider: 'Beispiel AG', country: 'Schweiz' }, providers: ['Google'] }
			} as never);
			expect(document.body.textContent).toContain(text);
		}
	});

	// #671: Zahlungserinnerung und Mahnung beide genannt, wie in docs/design/i18n-begriffe.md, auch ohne Anbieter und über Resend
	it('nennt Zahlungserinnerungen und Mahnungen auch beim eigenen Mailserver und bei Resend', () => {
		for (const [locale, sent, content] of [
			[
				'fr',
				'les rappels de paiement et les rappels suivants envoyés par e-mail',
				'pour un rappel de paiement ou un rappel suivant'
			],
			[
				'en',
				'payment reminders and further reminders sent by email',
				'for a payment reminder or further reminder'
			]
		] as const)
			for (const mail of ['smtp', 'resend'] as const) {
				overwriteGetLocale(() => locale);
				// each variant in its own container: the page of the one before stays mounted until the test ends
				const target = document.body.appendChild(document.createElement('div'));
				show(
					PrivacyPage,
					{ data: { recipient: null, providers: ['Google'], mail } } as never,
					target
				);
				expect(target.textContent).toContain(sent);
				expect(target.textContent).toContain(content);
			}
	});
});

// fach review grants-2 R-1, R-2 (#1686, #1685): the texts word for word, in all four languages
describe('Datenschutzerklärung zur Anmeldung und zu den Benutzern', () => {
	const login = {
		de: 'Sie können sich über Google anmelden. Dwello übernimmt dabei vom angemeldeten Konto nur Name, E-Mail-Adresse, die Kennung des Kontos beim Anbieter und die Angabe, ob der Anbieter die E-Mail-Adresse bestätigt hat. Damit prüft Dwello, ob das Konto Zugang hat, führt die Sitzung und zeigt den Namen in der Kopfzeile an. Ihr Passwort beim Anbieter sieht Dwello nie.',
		fr: 'Vous pouvez vous connecter via Google. Dwello ne reprend du compte connecté que le nom, l’adresse e-mail, l’identifiant du compte auprès du fournisseur et l’indication que le fournisseur a confirmé ou non l’adresse e-mail. Dwello les utilise pour vérifier que le compte a accès, gérer la session et afficher le nom dans l’en-tête. Dwello ne voit jamais votre mot de passe auprès du fournisseur.',
		it: 'Può accedere tramite Google. Dwello riceve dall’account solo nome, indirizzo e-mail, l’identificativo dell’account presso il fornitore e l’indicazione se il fornitore ha confermato l’indirizzo e-mail. Li usa per verificare che l’account abbia accesso, gestire la sessione e mostrare il nome nell’intestazione. Dwello non vede mai la Sua password presso il fornitore.',
		en: 'You can sign in through Google. Dwello receives only the name, email address and identifier of your account with the provider, and whether the provider has confirmed the email address. It uses them to check that the account has access, to run the session and to show the name in the header. Dwello never sees your password with the provider.'
	};
	const users = {
		de: 'Für jeden Benutzer speichert Dwello die E-Mail-Adresse, die Rolle, ob sein Zugang aktiv oder deaktiviert ist und wann er zuletzt deaktiviert wurde; eine Sitzung von vorher gilt nicht mehr.',
		fr: 'Pour chaque utilisateur, Dwello enregistre l’adresse e-mail, le rôle, si son accès est actif ou désactivé et quand il a été désactivé pour la dernière fois ; une session antérieure n’est plus valable.',
		it: 'Per ogni utente Dwello salva l’indirizzo e-mail, il ruolo, se il suo accesso è attivo o disattivato e quando è stato disattivato l’ultima volta; una sessione precedente non è più valida.',
		en: 'For every user, Dwello stores the email address, the role, whether their access is active or deactivated and when it was last deactivated; a session from before then no longer holds.'
	};

	it.each(['de', 'fr', 'it', 'en'] as const)('nennt auf %s die bestätigte Adresse und die letzte Deaktivierung', (locale) => {
		expect(m.privacy_login_1({ providers: 'Google' }, { locale })).toBe(login[locale]);
		expect(m.privacy_users_2({}, { locale })).toContain(users[locale]);
	});
});

// #1701: the texts the domain review gave word for word (fach review 1701 R-2, R-3)
describe('Datenschutzerklärung zum Abmelden', () => {
	const signOut = {
		de: "«Abmelden» beendet die Sitzung dieses Browsers; in anderen Browsern und auf anderen Geräten bleiben Sie angemeldet. Damit niemand eine beendete Sitzung weiterverwendet, etwa mit einem kopierten Cookie, speichert Dwello die zufällige Kennung der Sitzung und den Zeitpunkt der Abmeldung, ohne E-Mail-Adresse und ohne Kennung des Kontos, und löscht beides {lifetime} nach der Abmeldung.",
		fr: "«\u00a0Se déconnecter\u00a0» met fin à la session de ce navigateur\u00a0; dans les autres navigateurs et sur les autres appareils, vous restez connecté. Pour que personne ne réutilise une session terminée, par exemple avec un cookie copié, Dwello enregistre l’identifiant aléatoire de la session et le moment de la déconnexion, sans adresse e-mail ni identifiant du compte, et efface les deux {lifetime} après la déconnexion.",
		it: "«Disconnettersi» termina la sessione di questo browser; negli altri browser e sugli altri dispositivi resta connesso. Affinché nessuno riutilizzi una sessione terminata, per esempio con un cookie copiato, Dwello salva l’identificativo casuale della sessione e il momento della disconnessione, senza indirizzo e-mail e senza identificativo dell’account, e cancella entrambi {lifetime} dopo la disconnessione.",
		en: "«Sign out» ends the session of this browser; in other browsers and on other devices you stay signed in. So that nobody keeps using an ended session, for example with a copied cookie, Dwello stores the session’s random identifier and the time of the sign-out, without the email address and without the account’s identifier, and deletes both {lifetime} after the sign-out."
	};

	it.each(['de', 'fr', 'it', 'en'] as const)('sagt auf %s, was Dwello vom Abmelden speichert und wie lange', (locale) => {
		expect(m.privacy_login_signout({ lifetime: '{lifetime}' }, { locale })).toBe(signOut[locale]);
	});

	it('nennt die Dauer der Sitzung auf der Seite', () => {
		show(PrivacyPage, { data: { recipient: null, providers: [], sessionSeconds: 604800 } } as never);
		expect(document.body.textContent).toContain('und löscht beides 7 Tage nach der Abmeldung.');
	});
});
