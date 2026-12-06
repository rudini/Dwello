import { describe, expect, it } from 'vitest';
import { germanIn } from '../e2e/questions/language';

// #1542: a statement number carries the first 8 hex digits of its building's id, which may read as a German word
describe('Deutsch auf einer Seite in einer anderen Sprache', () => {
	it('liest eine Abrechnungsnummer nicht als deutsches Wort', () => {
		expect(germanIn(['NK-BAD66F87-2024-0001'], 'fr', [])).toEqual([]);
	});

	it('findet das deutsche Wort neben einer Abrechnungsnummer weiterhin', () => {
		expect(germanIn(['NK-BAD66F87-2024-0001 Bad und WC'], 'fr', [])).toEqual(['«NK-BAD66F87-2024-0001 Bad und WC» (bad)']);
	});

	// #1561: a random token in a URL can spell a German word («-von9…»)
	it('liest ein Token in einer Adresse nicht als deutsches Wort', () => {
		expect(germanIn(['http://localhost:3106/invite?token=-von9ZTptg0-R_VOI7nOGA791ZWZW76sE3QFoL4ESjY'], 'it', [])).toEqual([]);
	});

	it('liest ein Token hinter einem ausgeblendeten Wert in derselben Adresse nicht als deutsches Wort', () => {
		expect(germanIn(['https://x.ch/invite?email=verwalter@example.com&token=-von9ZTptg0'], 'it', [])).toEqual([]);
	});

	it('findet das deutsche Wort neben einer Adresse weiterhin', () => {
		expect(germanIn(['https://example.com/a Bad und WC'], 'fr', [])).toEqual(['«https://example.com/a Bad und WC» (bad)']);
	});
});
