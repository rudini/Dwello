/**
 * Mietzinsdepot routes (#1518): record or change the deposit of a rental contract, or remove one recorded by mistake;
 * used by the contract routes under their prefix
 */

import { Elysia, t } from 'elysia';
import { authMiddleware } from '../middleware/auth';
import { DEPOSIT_STATUSES } from '../db/deposit-schema';
import { errorBody } from '../services/coded-error';
import { getContract } from '../services/contract.service';
import { removeDeposit, setDeposit } from '../services/deposit.service';

// Mietzinsdepot (#1518): the amount in CHF; bank, number and the day paid in optional
const depositSchema = t.Object({
	amount: t.String({ pattern: '^(?!0+(\\.0{1,2})?$)\\d{1,8}(\\.\\d{1,2})?$' }), // above 0 (fallback review PR #1540)
	bank: t.Nullable(t.String({ maxLength: 200 })),
	account: t.Nullable(t.String({ maxLength: 200 })),
	paidOn: t.Nullable(t.String({ format: 'date' })),
	status: t.UnionEnum(DEPOSIT_STATUSES),
	statusOn: t.Nullable(t.String({ format: 'date' }))
});

export const depositRoutes = new Elysia()
	.use(authMiddleware)
	.put(
		'/:id/deposit',
		async ({ params, body, set }) => {
			if (!(await getContract(params.id))) {
				set.status = 404;
				return { error: 'Contract not found' };
			}
			try {
				await setDeposit(params.id, body);
				return { success: true };
			} catch (error) {
				set.status = 400;
				return errorBody(error, 'Failed to save the deposit');
			}
		},
		{ body: depositSchema }
	)
	.delete('/:id/deposit', async ({ params }) => {
		await removeDeposit(params.id);
		return { success: true };
	});
