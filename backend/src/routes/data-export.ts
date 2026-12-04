/**
 * The export of all data under «Einstellungen» (#496): the BFF makes the ZIP from it
 */

import { Elysia, t } from 'elysia';
import { LANGUAGES } from '../db/schema';
import { administratorOnly } from '../middleware/auth';
import { exportAllData } from '../services/data-export.service';

// #1527: exports are the Administrator's
export const dataExportRoutes = new Elysia({ prefix: '/api/v1/export' }).use(administratorOnly).get('/', ({ query }) => exportAllData(query.language), {
	query: t.Object({ language: t.UnionEnum(LANGUAGES) })
});
