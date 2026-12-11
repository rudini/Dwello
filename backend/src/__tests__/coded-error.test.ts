import { describe, expect, it, spyOn } from 'bun:test';
import { CodedError, errorBody } from '../services/coded-error';

describe('errorBody', () => {
	// #1509: the text of an unexpected error (a PostgreSQL or Drizzle message) is not for the client
	it('gibt bei einem unerwarteten Fehler nur den Ersatztext zurück und protokolliert ihn', () => {
		const log = spyOn(console, 'error').mockImplementation(() => {});
		const body = errorBody(new Error('relation "users" does not exist'), 'Failed to save');
		expect(body).toEqual({ error: 'Failed to save' });
		expect(log).toHaveBeenCalled();
		log.mockRestore();
	});

	it('gibt einen CodedError mit Code zurück', () => {
		expect(errorBody(new CodedError('X_CODE', 'Text'), 'Failed')).toMatchObject({ code: 'X_CODE' });
	});
});
