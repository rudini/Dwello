/**
 * Übergabeprotokoll routes (#1521)
 */

import { Elysia, t } from 'elysia';
import { authMiddleware } from '../middleware/auth';
import { HANDOVERS, type Handover } from '../db/schema';
import { createHandoverProtocol, handoverStart } from '../services/handover-protocol.service';
import type { HandoverStart } from '../api/handover';

const text = (max: number) => t.String({ maxLength: max });
const NOT_FOUND = { error: 'Contract not found or without a contract end' };
// checked here, not by t.UnionEnum: Elysia's defaults for it fail on a running server
const isHandover = (kind: string): kind is Handover => (HANDOVERS as readonly string[]).includes(kind);

export const handoverProtocolRoutes = new Elysia({ prefix: '/api/v1/contracts' })
	.use(authMiddleware)
	// What the form starts with: the Übergabetag proposed, who is present, the rooms and their items
	.get('/:id/handover/:kind', async ({ params, set }) => {
		const start = isHandover(params.kind) ? await handoverStart(params.id, params.kind) : null;
		if (start) {
			const { contract: _, ...answer } = start;
			return answer satisfies HandoverStart;
		}
		set.status = 404;
		return NOT_FOUND;
	})
	// The PDF of an Einzug or Auszug, stored with the tenant's documents
	.post(
		'/:id/handover',
		async ({ params, body, set }) => {
			const { kind } = body;
			const document = isHandover(kind) ? await createHandoverProtocol(params.id, { ...body, kind }) : 'incomplete';
			set.status = document === null ? 404 : document === 'incomplete' ? 400 : 201;
			if (document === null) return NOT_FOUND;
			// the form checks this before sending: never shown in the UI
			if (document === 'incomplete') return { error: 'A defect needs its description, at Auszug its liability' };
			return document;
		},
		{
			body: t.Object({
				kind: t.String(),
				handoverDate: t.String({ format: 'date' }),
				present: text(1000),
				entries: t.Array(
					t.Object({
						room: text(30),
						item: text(30),
						condition: t.Union([t.Literal('defect'), t.Literal('absent')]),
						note: t.Optional(text(1000)),
						liability: t.Optional(t.Union([t.Literal('tenant'), t.Literal('wear')]))
					})
				),
				meters: t.Optional(t.Object({ electricity: text(50), water: text(50), heating: text(50) })),
				keys: t.Optional(t.Nullable(t.Integer({ minimum: 0, maximum: 999 }))),
				remarks: t.Optional(text(5000))
			})
		}
	);
