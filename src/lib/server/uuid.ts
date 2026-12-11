/**
 * The id of a record is a UUID. One from a form or a query goes into a backend address, so anything else («..»,
 * «x%2Fexport», «a?») would point the signed-in request at another path there (#1377, #1496).
 */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
