import { describe, expect, it } from 'vitest';
import { load } from '../routes/config/+layout.server';

// #1527, #1533: the settings pages of the Administrators refuse a Verwalter; the daily work stays open to him
const asRole = (role: 'administrator' | 'manager', path: string) =>
	load({
		locals: {
			user: { sub: 's', email: 'v@example.com', name: 'V', provider: 'local', signedInAt: 0, role }
		},
		url: new URL(`http://localhost${path}`)
	} as never);

const ADMINISTRATOR_PAGES = [
	'/config/users',
	'/config/sender',
	'/config/ki',
	'/config/access-keys',
	'/config/audit-log',
	'/config/backup'
];

describe('Seiten der Administratoren (#1527)', () => {
	it.each(ADMINISTRATOR_PAGES)('verweigert %s einem Verwalter mit 403', (path) => {
		expect(() => asRole('manager', path)).toThrow(expect.objectContaining({ status: 403 }));
	});

	it.each(ADMINISTRATOR_PAGES)('öffnet %s einem Administrator', (path) => {
		expect(() => asRole('administrator', path)).not.toThrow();
	});

	it.each(['/config', '/config/categories', '/config/kinder'])(
		'öffnet %s einem Verwalter',
		(path) => {
			expect(() => asRole('manager', path)).not.toThrow();
		}
	);
});
