/**
 * The id of a record is a UUID. One from a form or a query goes into a backend address, so anything else («..»,
 * «x%2Fexport», «a?») would point the signed-in request at another path there (#1377, #1496).
 */
const GROUPS = '8,4,4,4,12';

export const isUuid = (value: unknown): value is string =>
	typeof value === 'string' && value.split('-').map((part) => part.length).join() === GROUPS && !/[^0-9a-f-]/i.test(value);
