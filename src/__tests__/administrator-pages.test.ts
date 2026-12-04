import { describe, expect, it } from 'vitest';
import { load as sender } from '../routes/config/sender/+page.server';
import { load as ki } from '../routes/config/ki/+page.server';
import { load as accessKeys } from '../routes/config/access-keys/+page.server';
import { load as auditLog } from '../routes/config/audit-log/+page.server';
import { load as newBackupCode } from '../routes/config/backup/+page.server';
import { load as backupSetup } from '../routes/backup/+page.server';
import { GET as emergencySheet } from '../routes/backup/sheet/+server';
import { POST as exportAll } from '../routes/config/export/+server';
import { GET as tenantExport } from '../routes/tenants/[id]/export/+server';

// #1527: the pages decided for the Administrator refuse a Verwalter before they ask the backend (which refuses too)
const PAGES = {
	sender,
	ki,
	accessKeys,
	auditLog,
	newBackupCode,
	backupSetup,
	emergencySheet,
	exportAll,
	tenantExport
};

const asRole = (role: 'administrator' | 'verwalter') => ({
	locals: {
		user: { sub: 's', email: 'v@example.com', name: 'V', provider: 'local', signedInAt: 0, role }
	},
	url: new URL('http://localhost/config'),
	params: { id: '00000000-0000-4000-8000-000000000000' },
	request: new Request('http://localhost/config', { method: 'POST', body: new FormData() }),
	cookies: { get: () => undefined },
	fetch: () => {
		throw new Error('asked the backend');
	}
});

describe('Seiten des Administrators (#1527)', () => {
	it.each(Object.entries(PAGES))('verweigert %s einem Verwalter mit 403', async (_name, page) => {
		await expect(
			Promise.resolve().then(() => (page as (event: unknown) => unknown)(asRole('verwalter')))
		).rejects.toMatchObject({
			status: 403
		});
	});

	it.each(Object.entries(PAGES))(
		'lässt %s für einen Administrator zum Backend',
		async (_name, page) => {
			await expect(
				Promise.resolve().then(() => (page as (event: unknown) => unknown)(asRole('administrator')))
			).rejects.toThrow('asked the backend');
		}
	);
});
