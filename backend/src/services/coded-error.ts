/**
 * Refusals the UI translates: a stable code and the values in the text, next to the backend's own text
 * (the response body is `{ error, code, params }`; see docs/api-specification.md for the codes)
 */

export type ErrorParams = Record<string, string | number>;

/** One error the UI can name in its language */
export type ErrorCode = { code: string; params: ErrorParams };

/** Body of a refused request: the backend's text with its code, and the codes of its parts (all formula errors) */
export type Refusal = ErrorCode & { error: string; causes?: ErrorCode[] };

export const refusal = (code: string, error: string, params: ErrorParams = {}): Refusal => ({ error, code, params });

/** A refused form: its first error as the code, every error with its field as `causes` (H-28, #717) */
export const fieldsRefused = (causes: ErrorCode[]): Refusal => ({ ...refusal(causes[0].code, 'Some fields are not valid', causes[0].params), causes });

export class CodedError extends Error {
	constructor(
		readonly code: string,
		message: string,
		readonly params: ErrorParams = {},
		readonly causes?: ErrorCode[]
	) {
		super(message);
	}
}

/** Body for a caught error the UI shows: a coded one as it is, any other logged and refused with `code` */
export function codedBody(error: unknown, code: string, message: string): Refusal {
	if (error instanceof CodedError) return errorBody(error, message) as Refusal;
	console.error(message, error);
	return refusal(code, message);
}

/** Body for a caught error: its text, with code and params when it has them */
export function errorBody(error: unknown, fallback: string): { error: string } | Refusal {
	if (error instanceof CodedError)
		return { ...refusal(error.code, error.message, error.params), ...(error.causes && { causes: error.causes }) };
	// #1509: an unexpected error (a PostgreSQL or Drizzle text) stays in the Protokoll, the client gets the fallback
	console.error(fallback, error);
	return { error: fallback };
}

/** A route's answer to a coded refusal with the status its code has in `status`; any other error is thrown on */
export const refusedWith =
	(status: Record<string, number>) => (error: unknown, set: { status?: number | string }) => {
		if (!(error instanceof CodedError) || !status[error.code]) throw error;
		set.status = status[error.code];
		return errorBody(error, error.message);
	};
