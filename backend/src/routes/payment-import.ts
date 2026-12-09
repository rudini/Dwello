import { Elysia, t } from 'elysia';
import { CodedError, codedBody } from '../services/coded-error';
import { importPayments } from '../services/payment-import.service';
import { swissToday } from '../services/today';

export const paymentImportRoutes = new Elysia({ prefix: '/api/v1/statements' })
	// «Bankauszug hochladen» (#1516): the camt files of an upload, the payments proposed; recorded with `confirm`, with
	// the credits not assigned that `choices` names assigned or ignored (#1517)
	.post(
		'/payment-import',
		async ({ body, set }) => {
			try {
				return await importPayments(body.files, swissToday(), body.confirm, body.choices);
			} catch (error) {
				set.status = error instanceof CodedError ? 400 : 500;
				return codedBody(error, 'BANK_STATEMENT_IMPORT_FAILED', 'Bank statement import failed');
			}
		},
		{ body: t.Object({ files: t.Array(t.String()), confirm: t.Optional(t.Boolean()), choices: t.Optional(t.Record(t.String(), t.String())) }) }
	);
