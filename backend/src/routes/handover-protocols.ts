/**
 * Übergabeprotokoll routes (#1521)
 */

import { Elysia, t } from 'elysia';
import { authMiddleware } from '../middleware/auth';
import { HANDOVERS } from '../db/schema';
import { CodedError, errorBody } from '../services/coded-error';
import { createHandoverProtocol } from '../services/handover-protocol.service';

export const handoverProtocolRoutes = new Elysia({ prefix: '/api/v1' })
	.use(authMiddleware)
	// The PDF of an Einzug or Auszug, stored with the tenant's documents
	.post(
		'/contracts/:id/handover',
		async ({ params, body, set }) => {
			try {
				const document = await createHandoverProtocol(params.id, body);
				set.status = 201;
				return document;
			} catch (error) {
				if (!(error instanceof CodedError)) throw error;
				set.status = 404;
				return errorBody(error, '');
			}
		},
		{
			body: t.Object({
				kind: t.UnionEnum(HANDOVERS),
				handoverDate: t.String({ format: 'date' })
			})
		}
	);
