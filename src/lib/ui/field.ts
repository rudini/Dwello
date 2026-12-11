/** Look of every text-like control: 48 px high, 16 px text, a border that stays visible (3:1) */
export const controlClass = (invalid: boolean) =>
	`block w-full min-h-12 rounded-control border-2 bg-surface px-4 py-2 text-base text-ink placeholder:text-ink-muted disabled:cursor-not-allowed disabled:bg-sunken ${
		invalid ? 'border-critical' : 'border-line-strong'
	}`;

/** What a Field hands its control: the id its label points to and the texts that describe it */
export interface FieldControl {
	id: string;
	describedBy: string | undefined;
	invalid: boolean;
}

/** Context a FilterBar sets: its fields show their help below the control, so a row's labels and controls line up (#1622) */
export const helpBelowKey = Symbol('help below the control');

/**
 * A long help text cut after its first sentences (#1627): what stays at the field, and the rest for «Mehr dazu»,
 * word for word. A sentence ends before a capital letter or «; a date («31.12.,») or «Art. 4» does not end one.
 */
export function splitHelp(text: string, keep: number): [string, string] {
	const sentences = text.split(/(?<=[.!?»])\s+(?=[A-ZÀ-ÝÉ«])/);
	return [sentences.slice(0, keep).join(' '), sentences.slice(keep).join(' ')];
}
