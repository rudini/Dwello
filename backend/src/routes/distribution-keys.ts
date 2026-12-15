/**
 * Distribution Key Routes
 * API endpoints for distribution key management
 */

import { Elysia, t } from 'elysia';
import { errorBody, refusal } from '../services/coded-error';
import { deleteResponse } from './delete-response';
import { distributionKeys } from '../db/schema';
import { refuseTooLong } from '../services/text-length';

// a formula is read before it is saved, as the test routes read it: at most 1000 characters (security audit)
const FORMULA_LIMIT = { formula: 1000 };
import { Conflict } from '../services/conflict';
import {
	listDistributionKeys,
	getDistributionKey,
	createDistributionKey,
	updateDistributionKey,
	deleteDistributionKey,
	testFormulaWithSamples
} from '../services/distribution-key.service';
import { parseFormula, validateFormulaForDistribution } from '../services/formula.service';
import type { MasterDataType } from '../api/distribution-key';
import { pageLimit } from './page-limit';

export const distributionKeyRoutes = new Elysia({ prefix: '/api/v1/distribution-keys' })
	// List all distribution keys
	.get(
		'/',
		async ({ query }) => {
			const { distributionKeys, total } = await listDistributionKeys({
				search: query.search,
				type: query.type as MasterDataType | undefined,
				limit: pageLimit(query.limit),
				offset: query.offset ? parseInt(query.offset) : undefined
			});

			return {
				data: distributionKeys,
				total,
				limit: query.limit ? pageLimit(query.limit) : 100,
				offset: query.offset ? parseInt(query.offset) : 0
			};
		},
		{
			query: t.Object({
				search: t.Optional(t.String()),
				type: t.Optional(t.String()),
				limit: t.Optional(t.String()),
				offset: t.Optional(t.String())
			})
		}
	)

	// Test a formula
	.post(
		'/test-formula',
		async ({ body }) => {
			const result = testFormulaWithSamples(body.formula);
			return result;
		},
		{
			body: t.Object({
				formula: t.String({ maxLength: 1000 })
			})
		}
	)

	// Parse a formula (check syntax without full validation)
	.post(
		'/parse-formula',
		async ({ body }) => {
			const result = parseFormula(body.formula);
			return result;
		},
		{
			body: t.Object({
				formula: t.String({ maxLength: 1000 })
			})
		}
	)

	// Validate a formula for distribution use
	.post(
		'/validate-formula',
		async ({ body }) => {
			const result = validateFormulaForDistribution(body.formula);
			return result;
		},
		{
			body: t.Object({
				formula: t.String({ maxLength: 1000 })
			})
		}
	)

	// Get a single distribution key
	.get(
		'/:id',
		async ({ params, set }) => {
			const key = await getDistributionKey(params.id);

			if (!key) {
				set.status = 404;
				return refusal('DISTRIBUTION_KEY_NOT_FOUND', 'Distribution key not found');
			}

			return key;
		},
		{
			params: t.Object({
				id: t.String()
			})
		}
	)

	// Create a new distribution key
	.post(
		'/',
		async ({ body, set }) => {
			try {
				const key = await createDistributionKey({
					name: body.name,
					nameDE: body.nameDE,
					nameFR: body.nameFR,
					nameIT: body.nameIT,
					nameEN: body.nameEN,
					type: body.type || 'custom',
					formula: body.formula,
					description: body.description,
					sortOrder: body.sortOrder
				});

				set.status = 201;
				return key;
			} catch (error) {
				set.status = error instanceof Conflict ? 409 : 400;
				return errorBody(error, 'Failed to create distribution key');
			}
		},
		{
			beforeHandle: refuseTooLong(distributionKeys, FORMULA_LIMIT),
			body: t.Object({
				name: t.String({ minLength: 1 }),
				nameDE: t.Optional(t.String()),
				nameFR: t.Optional(t.Nullable(t.String())),
				nameIT: t.Optional(t.Nullable(t.String())),
				nameEN: t.Optional(t.Nullable(t.String())),
				type: t.Optional(t.String()),
				formula: t.Optional(t.String()),
				description: t.Optional(t.String()),
				sortOrder: t.Optional(t.Number())
			})
		}
	)

	// Update a distribution key
	.put(
		'/:id',
		async ({ params, body, set }) => {
			try {
				const key = await updateDistributionKey(params.id, {
					name: body.name,
					nameDE: body.nameDE,
					nameFR: body.nameFR,
					nameIT: body.nameIT,
					nameEN: body.nameEN,
					formula: body.formula,
					description: body.description,
					sortOrder: body.sortOrder
				});

				if (!key) {
					set.status = 404;
					return refusal('DISTRIBUTION_KEY_NOT_FOUND', 'Distribution key not found');
				}

				return key;
			} catch (error) {
				set.status = error instanceof Conflict ? 409 : 400;
				return errorBody(error, 'Failed to update distribution key');
			}
		},
		{
			params: t.Object({
				id: t.String()
			}),
			beforeHandle: refuseTooLong(distributionKeys, FORMULA_LIMIT),
			body: t.Object({
				name: t.Optional(t.String({ minLength: 1 })),
				nameDE: t.Optional(t.String()),
				nameFR: t.Optional(t.Nullable(t.String())),
				nameIT: t.Optional(t.Nullable(t.String())),
				nameEN: t.Optional(t.Nullable(t.String())),
				formula: t.Optional(t.String()),
				description: t.Optional(t.String()),
				sortOrder: t.Optional(t.Number())
			})
		}
	)

	// Delete a distribution key
	.delete(
		'/:id',
		async ({ params, set }) => deleteResponse(set, await deleteDistributionKey(params.id)),
		{
			params: t.Object({
				id: t.String()
			})
		}
	);
