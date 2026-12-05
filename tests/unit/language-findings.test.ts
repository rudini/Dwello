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
});
