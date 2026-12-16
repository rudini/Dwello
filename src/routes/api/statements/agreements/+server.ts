import { json } from '@sveltejs/kit';
import { periodOf } from '$lib/accounting-period';
import { contractAgreements, runBuildings } from '$lib/server/statement-generation';
import type { RequestHandler } from './$types';

// Wizard step 3: per contract of the run, the Nebenkosten of the period it has not answered or does not agree (#91)
export const GET: RequestHandler = async ({ url, fetch }) =>
	json(
		await contractAgreements(fetch, {
			buildingIds: runBuildings(url.searchParams.get('buildingIds')),
			...periodOf(url.searchParams)
		})
	);
