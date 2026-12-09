/** #1519: the day one year after the end of the tenancy (Art. 257e Abs. 3 OR), by calendar date (Art. 77 Abs. 1 Ziff. 3, Abs. 2 OR; Fachreview 1519-1) */

import { describe, expect, it } from 'bun:test';
import { releaseDeadline } from '../services/deposit-release.service';

describe('Frist zur Freigabe des Mietzinsdepots', () => {
	it('ist der gleiche Tag ein Jahr nach dem Vertragsende', () => {
		expect(releaseDeadline('2025-06-30')).toBe('2026-06-30');
		expect(releaseDeadline('2025-12-31')).toBe('2026-12-31');
	});

	it('ist nach einem Ende am 29. Februar der letzte Tag des Februars', () => {
		expect(releaseDeadline('2024-02-29')).toBe('2025-02-28');
		expect(releaseDeadline('2028-02-29')).toBe('2029-02-28');
	});
});
