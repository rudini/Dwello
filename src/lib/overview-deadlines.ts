import { m } from '$lib/paraglide/messages';

/** A date the landlord should not miss, with how far away it is in words; `kind` is an id, shown via a message */
export interface Deadline {
	id: string;
	kind: 'Zahlungsfrist' | 'Vertragsende';
	name: string;
	date: string;
	days: number;
	when: string;
	href: string;
}

function when(days: number) {
	if (days < 0)
		return (-days === 1 ? m.dashboard_passed_one : m.dashboard_passed_many)({ days: -days });
	return days === 0
		? m.dashboard_today()
		: days === 1
			? m.dashboard_tomorrow()
			: m.dashboard_in_days({ days });
}

/** A deadline the backend lists for the overview, with its days from today (#815) */
export type BackendDeadline = Omit<Deadline, 'when' | 'href'>;

/** The backend's payment deadlines due soon or passed and contracts ending soon, in its order, worded and linked */
export const overviewDeadlines = (deadlines: BackendDeadline[]): Deadline[] =>
	deadlines.map((d) => ({
		...d,
		when: when(d.days),
		href: d.kind === 'Zahlungsfrist' ? `/statements/${d.id}` : `/contracts/${d.id}`
	}));
