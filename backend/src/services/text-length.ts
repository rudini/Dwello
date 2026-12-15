/**
 * #1201: a text longer than its varchar column, refused at its field as the invoice forms do since #743; without the
 * check the database refused it and the form showed only its general save error
 */
import { getTableColumns, type Table } from 'drizzle-orm';
import { fieldsRefused, type ErrorCode } from './coded-error';

/** Each entered text longer than its column of `table`, or than its limit in `limits` (a text column), as `field`
 * names it; characters as PostgreSQL counts them */
export function tooLongErrors(table: Table, entered: object, field = (key: string) => key, limits: Record<string, number> = {}): ErrorCode[] {
	const values = entered as Record<string, unknown>;
	return Object.entries(getTableColumns(table)).flatMap(([key, column]) => {
		const max = limits[key] ?? (column as { length?: number }).length;
		const value = values[key];
		const length = typeof value === 'string' ? [...value].length : 0;
		return max && length > max ? [{ code: 'TEXT_TOO_LONG', params: { field: field(key), max, length } }] : []; // #1318: and the entered length
	});
}

/** The form's `errors`, then each text too long for its column at a field without an error: one per field, as before */
export const withTooLong = (errors: ErrorCode[], table: Table, entered: object, field?: (key: string) => string) => [
	...errors,
	...tooLongErrors(table, entered, field).filter((long) => !errors.some((error) => error.params.field === long.params.field))
];

/** A route's beforeHandle: refuses a body with a text longer than its column (or its limit), every such field at once */
export const refuseTooLong =
	(table: Table, limits?: Record<string, number>) =>
	({ body, set }: { body: unknown; set: { status?: number | string } }) => {
		const errors = tooLongErrors(table, body as object, undefined, limits);
		if (!errors.length) return;
		set.status = 400;
		return fieldsRefused(errors);
	};
