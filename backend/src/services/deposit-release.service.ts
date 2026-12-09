/** #1519: the overview's reminder to release a Mietzinsdepot after the Vertragsende (Art. 257e Abs. 3 OR) */

import { db } from '../db/connection';
import { depositsIn } from './deposit.service';
import { swissToday } from './today';

/**
 * The day one year after the Vertragsende (Art. 257e Abs. 3 OR) by calendar date; without that day in its month, its
 * last day (Art. 77 Abs. 1 Ziff. 3, Abs. 2 OR); not moved past a Sunday or holiday, so never too late (Fachreview 1519-1)
 */
export function releaseDeadline(endDate: string) {
	const [year, month, day] = endDate.split('-').map(Number);
	const deadline = new Date(Date.UTC(year + 1, month - 1, day));
	if (deadline.getUTCMonth() !== month - 1) deadline.setUTCDate(0);
	return deadline.toISOString().slice(0, 10);
}

/**
 * #1519: each Mietzinsdepot not yet released of a contract ended before today, with its deadline and whether it
 * passed; not while the overview asks whether the tenant stayed (`undecided`, A-6, Art. 266 Abs. 2 OR)
 */
export async function openDeposits(
	contracts: { id: string; tenantName: string; endDate: string | null }[],
	undecided: { id: string }[]
) {
	const ended = contracts.flatMap(({ id, tenantName, endDate }) =>
		endDate && endDate < swissToday() && !undecided.some((c) => c.id === id)
			? [{ id, tenantName, endDate }]
			: []
	);
	const deposits = await depositsIn(db);
	return ended.flatMap(({ id, tenantName, endDate }) => {
		const deposit = deposits.get(id);
		if (!deposit || deposit.status === 'released') return [];
		const releaseBy = releaseDeadline(endDate);
		const requestedOn = deposit.status === 'release_requested' ? deposit.statusOn : null;
		return [{ id, tenantName, endDate, releaseBy, passed: releaseBy < swissToday(), requestedOn }];
	});
}
