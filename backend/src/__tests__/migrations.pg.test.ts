/**
 * Applying the SQL migrations to a database (real PostgreSQL, one throwaway database per case)
 */

import { afterAll, describe, expect, it } from 'bun:test';
import { copyFile, cp, mkdtemp, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { basename, join } from 'path';
import pg from 'pg';
import { migrate } from '../db/migrate';

const server = 'postgresql://dwello:dwello@localhost:5432';
const migrations = join(import.meta.dir, '..', '..', 'migrations');
const databases: string[] = [];

async function query(database: string, sql: string) {
	const client = new pg.Client({ connectionString: `${server}/${database}` });
	await client.connect();
	try {
		return (await client.query(sql)).rows;
	} finally {
		await client.end();
	}
}

async function database() {
	const name = `dwello_migrate_${crypto.randomUUID().replace(/-/g, '')}`;
	await query('postgres', `CREATE DATABASE "${name}"`);
	databases.push(name);
	return name;
}

const files = (await readdir(migrations)).filter((file) => file.endsWith('.sql')).sort();

afterAll(async () => {
	for (const name of databases) await query('postgres', `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
}, 60_000); // a dozen databases take longer than the default 5 s on a busy machine

// The categories whose description 0021 completes (#204, #220); every KI prompt lists the descriptions
const described = `'Heating', 'Garden Maintenance', 'Waste Disposal', 'TV/Cable', 'Building Insurance', 'Administration'`;

/** A database with every migration except the given one (by default 0021_category_descriptions.sql), or from it on */
async function withoutDescriptions(migration = '0021_category_descriptions.sql', later = false) {
	const left = (file: string) => !file.endsWith('.sql') || (later ? basename(file) < migration : !file.endsWith(migration));
	const name = await database();
	const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
	try {
		await cp(migrations, before, { recursive: true, filter: left });
		await migrate(`${server}/${name}`, before);
	} finally {
		await rm(before, { recursive: true });
	}
	return name;
}

describe('Migrationen anwenden', () => {
	it('richtet eine leere Datenbank mit allen Migrationen ein und wiederholt nichts', async () => {
		const name = await database();

		expect(await migrate(`${server}/${name}`, migrations)).toEqual(files);
		expect(await migrate(`${server}/${name}`, migrations)).toEqual([]);
	});

	// Die Migrationen wurden im Oktober 2026 zu einer neuen Basis zusammengefasst; eine ältere Datenbank bekäme sonst
	// die Stammdaten ein zweites Mal
	it('lehnt eine Datenbank ab, die Migrationen kennt, die es nicht mehr gibt', async () => {
		const name = await database();
		await query(name, 'CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
		await query(name, `INSERT INTO schema_migrations (name) VALUES ('0001_initial_schema.sql')`);

		await expect(migrate(`${server}/${name}`, migrations)).rejects.toThrow(
			'Die Datenbank stammt von Migrationen, die es nicht mehr gibt (0001_initial_schema.sql). Eine lokale Datenbank neu aufsetzen: bun run db:reset. Eine Installation nicht zurücksetzen (alle Daten gingen verloren), sondern mit der Version starten, mit der sie zuletzt lief.'
		);
	});

	// Eine früher von docker-compose (initdb) eingerichtete Datenbank hat Tabellen, aber keine Buchführung
	it('lehnt eine Datenbank mit Tabellen, aber ohne Buchführung der Migrationen ab', async () => {
		const name = await database();
		await query(name, 'CREATE TABLE buildings (id uuid PRIMARY KEY)');

		await expect(migrate(`${server}/${name}`, migrations)).rejects.toThrow(
			'Die Datenbank wurde ohne diese Migrationen eingerichtet. Eine lokale Datenbank neu aufsetzen: bun run db:reset. Eine Installation nicht zurücksetzen (alle Daten gingen verloren), sondern mit der Version starten, mit der sie zuletzt lief.'
		);
	});

	// U1 (#782): an update whose migration fails keeps the landlord's data as it was and says which file failed and why;
	// pins behaviour the migration runner already has
	it('lässt die Daten unverändert, wenn eine Migration scheitert, und nennt Datei und Ursache', async () => {
		const name = await database();
		await migrate(`${server}/${name}`, migrations);
		await query(name, `INSERT INTO buildings (name, address, postal_code, city, canton) VALUES ('Ahornhof', 'Testweg 1', '8400', 'Winterthur', 'ZH')`);
		const broken = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		try {
			await cp(migrations, broken, { recursive: true });
			await Bun.write(join(broken, '9999_broken.sql'), `DELETE FROM buildings;\nALTER TABLE buildings ADD COLUMN missing_default text NOT NULL;\nSELECT no_such_column FROM buildings;`);

			await expect(migrate(`${server}/${name}`, broken)).rejects.toThrow(
				'Migration 9999_broken.sql fehlgeschlagen: column "no_such_column" does not exist'
			);
		} finally {
			await rm(broken, { recursive: true });
		}
		expect(await query(name, 'SELECT name FROM buildings')).toEqual([{ name: 'Ahornhof' }]);
		expect(await query(name, `SELECT name FROM schema_migrations WHERE name = '9999_broken.sql'`)).toEqual([]);
	});

	// #718: vor einer Migration die Sicherung; scheitert sie, läuft keine Migration
	it('ruft vor einer Migration die Sicherung auf, nicht aber, wenn nichts zu migrieren ist', async () => {
		const name = await withoutDescriptions();
		const calls: string[][] = [];
		await migrate(`${server}/${name}`, migrations, async (pending) => void calls.push(pending));
		await migrate(`${server}/${name}`, migrations, async (pending) => void calls.push(pending));
		expect(calls).toEqual([['0021_category_descriptions.sql']]);
	});

	it('wendet keine Migration an, wenn die Sicherung davor scheitert', async () => {
		const name = await withoutDescriptions();
		await expect(migrate(`${server}/${name}`, migrations, async () => { throw new Error('Sicherung fehlgeschlagen'); })).rejects.toThrow('Sicherung fehlgeschlagen');
		expect(await query(name, `SELECT name FROM schema_migrations WHERE name = '0021_category_descriptions.sql'`)).toEqual([]);
	});

	it('ergänzt die Beschreibungen vordefinierter Kategorien um das, was nicht dazugehört', async () => {
		const name = await withoutDescriptions();

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, `SELECT name, description FROM categories WHERE name IN (${described}) ORDER BY sort_order`)).toEqual([
			{ name: 'Heating', description: 'Brennstoff, Energie, Wartung und Betrieb der Heizung, auch Versicherung nur der Heizungsanlage und Verwaltungsarbeit für den Heizbetrieb; ohne Reparatur, Erneuerung, Verzinsung und Abschreibung der Anlage' },
			{ name: 'Garden Maintenance', description: 'Laufende Pflege von Garten und Umgebung: Rasenmähen, Rückschnitt von Sträuchern, Laub- und Unkrautentfernung; ohne Neubepflanzung, Baumfällung, Rasensanierung und Anschaffung von Geräten' },
			// 0029 ran before 0021 here and found its seeded text not yet
			{ name: 'Waste Disposal', description: 'Kehrichtgebühren und Grünabfuhr; ohne Räumungen, die der Vermieter bestellt' },
			{ name: 'TV/Cable', description: 'Laufende Grundgebühr des Kabelnetzes; ohne Installation des Anschlusses' },
			{ name: 'Building Insurance', description: 'Prämien der Gebäudeversicherung; ohne Prämien, die nur die Heizungsanlage versichern (gehören zur Heizung)' },
			{ name: 'Administration', description: 'Allgemeine Verwaltungskosten; ohne Verwaltungsarbeit für den Heizbetrieb, z. B. Brennstoff bestellen (gehört zur Heizung), und ohne Verwaltungspauschale' }
		]);
		// #452 point 5 (#399), 0029
		expect(await query(name, `SELECT description FROM categories WHERE name = 'Elevator'`)).toEqual([
			{ description: 'Strom, Notruftelefon und Wartung des Lifts, bei einem Vollservicevertrag nur der Anteil der Wartung; ohne Reparaturen und Ersatzteile' }
		]);
	});

	// #452 points 5 (#399) and 6 (#220)
	it('nennt beim Lift den Anteil eines Vollservicevertrags und nimmt beim Kehricht wertabhängige Grundgebühren aus', async () => {
		const name = await withoutDescriptions('0029_lift_waste_descriptions.sql');

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, `SELECT name, description FROM categories WHERE name IN ('Elevator', 'Waste Disposal') ORDER BY name`)).toEqual([
			{ name: 'Elevator', description: 'Strom, Notruftelefon und Wartung des Lifts, bei einem Vollservicevertrag nur der Anteil der Wartung; ohne Reparaturen und Ersatzteile' },
			{ name: 'Waste Disposal', description: 'Kehrichtgebühren nach Gebrauch und Grünabfuhr; ohne Grümpelräumungen, die der Vermieter bestellt, und Grundgebühren, die vom Wert der Liegenschaft abhängen' }
		]);
	});

	// #452 points 5 and 6: only the seeded texts change
	it('lässt die Beschreibungen von Lift und Kehricht, die der Vermieter geändert hat, wie sie sind', async () => {
		const name = await withoutDescriptions('0029_lift_waste_descriptions.sql');
		await query(name, `UPDATE categories SET description = 'Eigener Text ' || name WHERE name IN ('Elevator', 'Waste Disposal')`);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, `SELECT name, description FROM categories WHERE name IN ('Elevator', 'Waste Disposal') ORDER BY name`)).toEqual([
			{ name: 'Elevator', description: 'Eigener Text Elevator' },
			{ name: 'Waste Disposal', description: 'Eigener Text Waste Disposal' }
		]);
	});

	it('lässt eine Beschreibung, die der Vermieter geändert hat, wie sie ist', async () => {
		const name = await withoutDescriptions();
		await query(name, `UPDATE categories SET description = 'Eigener Text ' || name WHERE name IN (${described})`);

		await migrate(`${server}/${name}`, migrations);

		const rows = await query(name, `SELECT name, description FROM categories WHERE name IN (${described})`);
		expect(rows.filter((row) => row.description !== `Eigener Text ${row.name}`)).toEqual([]);
		expect(rows).toHaveLength(6);
	});

	// #63: Rätoromanisch ist keine Sprache des Mieters mehr; wer sie hatte, erhält Deutsch
	it('setzt Mieter auf Rätoromanisch auf Deutsch und nimmt die Sprache nicht mehr an', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0012_tenant_language_without_rm.sql')) {
			await copyFile(join(migrations, file), join(before, file));
		}
		await migrate(`${server}/${name}`, before);
		await query(name, `INSERT INTO tenants (first_name, last_name, language) VALUES ('Gian', 'Caduff', 'rm'), ('Lea', 'Rossi', 'it')`);
		await query(name, `INSERT INTO configuration (key, value) VALUES ('default_language', 'rm')`);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, 'SELECT first_name, language FROM tenants ORDER BY first_name')).toEqual([
			{ first_name: 'Gian', language: 'de' },
			{ first_name: 'Lea', language: 'it' }
		]);
		expect(await query(name, `SELECT value FROM configuration WHERE key = 'default_language'`)).toEqual([{ value: 'de' }]);
		await expect(query(name, `UPDATE tenants SET language = 'rm'`)).rejects.toThrow('tenants_language_check');
	});
	// #79: ein Entwurf erhält die Rundung zugunsten des Mieters; was versendet ist, behält den Saldo, den der Mieter erhielt
	it('rundet den Saldo der Entwürfe neu und lässt versendete Abrechnungen, wie sie sind', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0016_statement_balance_tenant_favour.sql')) {
			await copyFile(join(migrations, file), join(before, file));
		}
		await migrate(`${server}/${name}`, before);
		await query(
			name,
			`WITH b AS (INSERT INTO buildings (name, address, postal_code, city, canton) VALUES ('Testhof', 'Testweg 1', '8400', 'Winterthur', 'ZH') RETURNING id),
			a AS (INSERT INTO apartments (building_id, number, area, rooms) SELECT id, '1.01', 50, 2 FROM b RETURNING id),
			t AS (INSERT INTO tenants (first_name, last_name) VALUES ('Test', 'Mieter') RETURNING id),
			c AS (INSERT INTO rental_contracts (apartment_id, tenant_id, start_date, base_rent, monthly_advance_payment)
				SELECT a.id, t.id, '2020-01-01', 900, 20 FROM a, t RETURNING id, apartment_id, tenant_id)
			INSERT INTO utility_statements (tenant_id, apartment_id, contract_id, statement_number, period_start, period_end,
				statement_date, rental_days, rental_start, rental_end, total_costs, total_advance_payments, balance, status, pdf_blob)
			SELECT tenant_id, apartment_id, id, n, '2024-01-01', '2024-12-31', '2025-01-15', 366, '2024-01-01', '2024-12-31', 1031.03, advance, balance, status, 'pdf'
			FROM c, (VALUES ('S-1', 240, 791.05, 'draft'), ('S-2', 1080, -48.95, 'draft'), ('S-3', 1031.00, 0.05, 'draft'),
				('S-4', 1031.04, 0.00, 'draft'), ('S-5', 1031.03, 0.00, 'draft'), ('S-6', 240, 791.05, 'sent'), ('S-7', 1080, -48.95, 'paid'))
				AS s (n, advance, balance, status)`
		);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, 'SELECT statement_number, balance, pdf_blob FROM utility_statements ORDER BY statement_number')).toEqual([
			{ statement_number: 'S-1', balance: '791.00', pdf_blob: null },
			{ statement_number: 'S-2', balance: '-49.00', pdf_blob: null },
			{ statement_number: 'S-3', balance: '0.00', pdf_blob: null },
			{ statement_number: 'S-4', balance: '-0.05', pdf_blob: null },
			{ statement_number: 'S-5', balance: '0.00', pdf_blob: 'pdf' },
			{ statement_number: 'S-6', balance: '791.05', pdf_blob: 'pdf' },
			{ statement_number: 'S-7', balance: '-48.95', pdf_blob: 'pdf' }
		]);
	});
	// #91: a contract with statements agrees what it was billed and what it could have been billed until its last
	// statement, one without statements every umlagefähige category; stored statements stay as they are
	it('übernimmt die vereinbarten Nebenkosten bestehender Mietverträge aus ihren Abrechnungen', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0020_contract_categories.sql')) {
			await copyFile(join(migrations, file), join(before, file));
		}
		await migrate(`${server}/${name}`, before);
		await query(
			name,
			`WITH b AS (INSERT INTO buildings (name, address, postal_code, city, canton) VALUES ('Testhof', 'Testweg 1', '8400', 'Winterthur', 'ZH') RETURNING id),
			a AS (INSERT INTO apartments (building_id, number, area, rooms) SELECT id, n, 50, 2 FROM b, (VALUES ('1.01'), ('1.02')) AS x (n) RETURNING id, number),
			t AS (INSERT INTO tenants (first_name, last_name) VALUES ('Billed', 'Mieter'), ('Fresh', 'Mieter') RETURNING id, first_name),
			c AS (INSERT INTO rental_contracts (apartment_id, tenant_id, start_date, base_rent, monthly_advance_payment)
				SELECT a.id, t.id, '2020-01-01', 900, 20 FROM a, t WHERE (a.number = '1.01') = (t.first_name = 'Billed') RETURNING id, apartment_id, tenant_id),
			s AS (INSERT INTO utility_statements (tenant_id, apartment_id, contract_id, statement_number, period_start, period_end,
				statement_date, rental_days, rental_start, rental_end, total_costs, total_advance_payments, balance, status)
				SELECT c.tenant_id, c.apartment_id, c.id, 'S-1', '2024-01-01', '2024-12-31', '2025-01-15', 366, '2024-01-01', '2024-12-31', 500, 240, 260, 'sent'
				FROM c JOIN t ON t.id = c.tenant_id WHERE t.first_name = 'Billed' RETURNING id)
			INSERT INTO utility_statement_line_items (statement_id, category_id, description, total_amount, tenant_share)
			SELECT s.id, categories.id, categories.name, 1000, 500 FROM s, categories WHERE categories.name IN ('Caretaker', 'Administration')`
		);
		// a position of a category no longer umlagefähig gives no agreement (code review C-2); recorded after the statement,
		// in its period: it could have been billed; one after the last period or before the contract could not
		await query(
			name,
			`INSERT INTO invoices (building_id, category_id, billing_entity_name, description, amount, invoice_date, is_valid_utility_cost)
			SELECT buildings.id, categories.id, 'Muster AG', categories.name, 400, d::date, true FROM buildings, categories,
				(VALUES ('Elevator', '2024-06-30'), ('Garden Maintenance', '2025-03-31'), ('Snow Removal', '2019-12-31')) AS x (category, d) WHERE categories.name = x.category`
		);

		await migrate(`${server}/${name}`, migrations);

		const agreed = async (firstName: string) =>
			(
				await query(
					name,
					`SELECT categories.name FROM contract_categories JOIN categories ON categories.id = category_id
					JOIN rental_contracts ON rental_contracts.id = contract_id JOIN tenants ON tenants.id = tenant_id
					WHERE tenants.first_name = '${firstName}' AND agreed ORDER BY categories.name`
				)
			).map((row) => row.name);
		const umlagefaehig = (await query(name, 'SELECT name FROM categories WHERE is_allowed_utility_cost ORDER BY name')).map((row) => row.name);
		expect(await agreed('Billed')).toEqual(['Caretaker', 'Elevator']);
		expect(await agreed('Fresh')).toEqual(umlagefaehig);
		expect(await query(name, 'SELECT total_costs, agreed_category_ids FROM utility_statements')).toEqual([
			{ total_costs: '500.00', agreed_category_ids: null }
		]);
	});

	// #1088: jedes Gebäude bekommt die Abrechnungsperiode seiner letzten ganzen Abrechnung, ohne eine die bisherige
	// Einstellung; die Einstellung und ihr Wechsel verschwinden
	it('gibt jedem Gebäude die Abrechnungsperiode seiner letzten ganzen Abrechnung, sonst die der Einstellung', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0042')) await copyFile(join(migrations, file), join(before, file));
		await migrate(`${server}/${name}`, before);
		await query(
			name,
			`INSERT INTO configuration (key, value) VALUES ('accounting_period', 'november-october'), ('accounting_period_changed', '2025-03-01:july-june')
			ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
		);
		await query(
			name,
			`WITH b AS (INSERT INTO buildings (name, address, postal_code, city, canton)
				VALUES ('Gewechselt', 'Weg 1', '8400', 'Winterthur', 'ZH'), ('Juli', 'Weg 2', '8400', 'Winterthur', 'ZH'),
				('Ohne', 'Weg 3', '8400', 'Winterthur', 'ZH'), ('Kurz', 'Weg 4', '8400', 'Winterthur', 'ZH') RETURNING id, name),
			a AS (INSERT INTO apartments (building_id, number, area, rooms) SELECT id, '1.01', 50, 2 FROM b RETURNING id, building_id),
			t AS (INSERT INTO tenants (first_name, last_name) VALUES ('Eva', 'Frei') RETURNING id),
			c AS (INSERT INTO rental_contracts (apartment_id, tenant_id, start_date, base_rent, monthly_advance_payment)
				SELECT a.id, t.id, '2020-01-01', 900, 20 FROM a, t RETURNING id, apartment_id, tenant_id)
			INSERT INTO utility_statements (tenant_id, apartment_id, contract_id, statement_number, period_start, period_end,
				statement_date, rental_days, rental_start, rental_end, total_costs, total_advance_payments, balance, status)
			SELECT c.tenant_id, c.apartment_id, c.id, 'S-' || b.name || p.s, p.s::date, p.e::date, '2026-01-15', 300, p.s::date, p.e::date, 0, 0, 0, 'sent'
			FROM c JOIN a ON a.id = c.apartment_id JOIN b ON b.id = a.building_id
			JOIN (VALUES ('Gewechselt', '2022-07-01', '2023-06-30'), ('Gewechselt', '2024-01-01', '2024-12-31'),
				('Gewechselt', '2025-01-01', '2025-03-31'), ('Juli', '2023-07-01', '2024-06-30'), ('Kurz', '2024-10-01', '2024-12-31')) AS p (b, s, e)
			ON p.b = b.name`
		);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, 'SELECT name, accounting_period FROM buildings ORDER BY name')).toEqual([
			{ name: 'Gewechselt', accounting_period: 'calendar' },
			{ name: 'Juli', accounting_period: 'july-june' },
			{ name: 'Kurz', accounting_period: 'november-october' },
			{ name: 'Ohne', accounting_period: 'november-october' }
		]);
		expect(await query(name, `SELECT key FROM configuration WHERE key LIKE 'accounting_period%'`)).toEqual([]);
	});

	// #100: Brennstoff ist die Heizung und jede Heizkosten-Kategorie, die schon einen Tankbestand hat; sonst liesse sich
	// ihr nächster Endbestand nicht mehr erfassen
	it('kennzeichnet die Heizung und Heizkosten-Kategorien mit Tankbestand als Brennstoff', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0024_category_fuel.sql')) {
			await copyFile(join(migrations, file), join(before, file));
		}
		await migrate(`${server}/${name}`, before);
		await query(
			name,
			`WITH b AS (INSERT INTO buildings (name, address, postal_code, city, canton) VALUES ('Testhof', 'Testweg 1', '8400', 'Winterthur', 'ZH') RETURNING id),
			wood AS (INSERT INTO categories (name, name_de, is_heating_cost, type) VALUES ('Holz', 'Holz', true, 'custom') RETURNING id),
			service AS (INSERT INTO categories (name, name_de, is_heating_cost, type) VALUES ('Service', 'Service', true, 'custom') RETURNING id),
			-- Heizkosten later removed: Brennstoff only with them, else no change of the category could be saved (Fachreview V-9)
			gas AS (INSERT INTO categories (name, name_de, is_heating_cost, type) VALUES ('Gas', 'Gas', false, 'custom') RETURNING id)
			INSERT INTO fuel_stocks (building_id, category_id, reading_date, amount)
			SELECT b.id, wood.id, DATE '2025-12-31', 900 FROM b, wood UNION ALL SELECT b.id, gas.id, DATE '2024-12-31', 100 FROM b, gas`
		);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, `SELECT name FROM categories WHERE is_fuel ORDER BY name`)).toEqual([{ name: 'Heating' }, { name: 'Holz' }]);
	});
	// #464: every contract keeps its Akonto from its Vertragsbeginn; statements already created keep their totals
	it('übernimmt das Akonto bestehender Mietverträge ab Vertragsbeginn und lässt Abrechnungen, wie sie sind', async () => {
		const name = await database();
		const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
		for (const file of files.filter((file) => file < '0026_contract_advance_payments.sql')) {
			await copyFile(join(migrations, file), join(before, file));
		}
		await migrate(`${server}/${name}`, before);
		await query(
			name,
			`WITH b AS (INSERT INTO buildings (name, address, postal_code, city, canton) VALUES ('Testhof', 'Testweg 1', '8400', 'Winterthur', 'ZH') RETURNING id),
			a AS (INSERT INTO apartments (building_id, number, area, rooms) SELECT id, '1.01', 50, 2 FROM b RETURNING id),
			t AS (INSERT INTO tenants (first_name, last_name) VALUES ('Akonto', 'Mieter') RETURNING id),
			c AS (INSERT INTO rental_contracts (apartment_id, tenant_id, start_date, base_rent, monthly_advance_payment)
				SELECT a.id, t.id, '2020-03-15', 900, 200 FROM a, t RETURNING id, apartment_id, tenant_id)
			INSERT INTO utility_statements (tenant_id, apartment_id, contract_id, statement_number, period_start, period_end,
				statement_date, rental_days, rental_start, rental_end, total_costs, total_advance_payments, balance, status)
			SELECT tenant_id, apartment_id, id, 'S-1', '2024-01-01', '2024-12-31', '2025-01-15', 366, '2024-01-01', '2024-12-31', 2000, 1800, 200, 'sent' FROM c`
		);

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, "SELECT to_char(valid_from, 'YYYY-MM-DD') AS valid_from, amount FROM contract_advance_payments")).toEqual([
			{ valid_from: '2020-03-15', amount: '200.00' }
		]);
		expect(await query(name, 'SELECT total_advance_payments, advance_lines FROM utility_statements')).toEqual([
			{ total_advance_payments: '1800.00', advance_lines: null }
		]);
	});

	// #1527: an installation from before the roles keeps its accounts, each an active Administrator
	it('macht die Konten mit Passwort einer bestehenden Installation zu aktiven Administratoren', async () => {
		const name = await withoutDescriptions('0051_users.sql', true);
		await query(name, "INSERT INTO local_accounts (email, password_hash) VALUES ('alt@example.com', 'hash')");

		await migrate(`${server}/${name}`, migrations);

		expect(await query(name, 'SELECT email, role, active FROM users')).toEqual([
			{ email: 'alt@example.com', role: 'administrator', active: true }
		]);
	});

	describe('fr/it/en-Namen der vordefinierten Stammdaten (#345, #461)', () => {
		const migration = '0027_master_data_names.sql';
		const names = (database: string) =>
			query(
				database,
				`SELECT 'category' AS kind, name, name_fr, name_it, name_en FROM categories WHERE type = 'predefined'
				UNION ALL SELECT 'key', name, name_fr, name_it, name_en FROM distribution_keys WHERE type = 'predefined'
				UNION ALL SELECT 'profile', name, name_fr, name_it, name_en FROM heating_profiles WHERE type = 'predefined'
				ORDER BY kind, name`
			);
		async function beforeNames() {
			const name = await database();
			const before = await mkdtemp(join(tmpdir(), 'dwello-migrations-'));
			try {
				for (const file of files.filter((file) => file < migration)) await copyFile(join(migrations, file), join(before, file));
				await migrate(`${server}/${name}`, before);
			} finally {
				await rm(before, { recursive: true });
			}
			return name;
		}

		it('gibt den vordefinierten Kategorien, Verteilschlüsseln und Heizprofilen die geprüften Namen', async () => {
			const name = await beforeNames();
			const before = await names(name);
			const germanBefore = await query(name, `SELECT name, name_de FROM categories ORDER BY name`);

			await migrate(`${server}/${name}`, migrations);

			const after = await names(name);
			const changed = after.filter((row, i) => JSON.stringify(row) !== JSON.stringify(before[i]));
			expect(changed).toEqual([
				{ kind: 'category', name: 'Building Insurance', name_fr: 'Assurance du bâtiment', name_it: 'Assicurazione dell’immobile', name_en: 'Building Insurance' },
				{ kind: 'category', name: 'Capital Improvements', name_fr: 'Investissements créant des plus-values', name_it: 'Investimenti di valorizzazione', name_en: 'Capital Improvements' },
				{ kind: 'category', name: 'Caretaker', name_fr: 'Conciergerie', name_it: 'Custode', name_en: 'Caretaker' },
				{ kind: 'category', name: 'Chimney Sweep', name_fr: 'Ramonage', name_it: 'Spazzacamino', name_en: 'Chimney Sweep' },
				{ kind: 'category', name: 'Electricity Common Areas', name_fr: 'Électricité des parties communes', name_it: 'Elettricità parti comuni', name_en: 'Common Area Electricity' },
				{ kind: 'category', name: 'Elevator', name_fr: 'Ascenseur', name_it: 'Ascensore', name_en: 'Lift' },
				{ kind: 'category', name: 'Fire Extinguisher Maintenance', name_fr: 'Maintenance des extincteurs', name_it: 'Manutenzione estintori', name_en: 'Fire Extinguisher Servicing' },
				{ kind: 'category', name: 'Garden Maintenance', name_fr: 'Entretien du jardin', name_it: 'Cura del giardino', name_en: 'Garden Maintenance' },
				{ kind: 'category', name: 'Snow Removal', name_fr: 'Déneigement', name_it: 'Sgombero neve', name_en: 'Snow Clearing' },
				{ kind: 'category', name: 'TV/Cable', name_fr: 'Téléréseau', name_it: 'TV/Cavo', name_en: 'TV/Cable' },
				{ kind: 'category', name: 'Waste Disposal', name_fr: 'Enlèvement des ordures', name_it: 'Rifiuti', name_en: 'Waste Disposal' },
				{ kind: 'key', name: 'Heating (Area 70% / Unit 30%)', name_fr: 'Chauffage (surface 70\u00a0% / logement 30\u00a0%)', name_it: 'Riscaldamento (superficie 70\u00a0% / unità 30\u00a0%)', name_en: 'Heating (Area 70% / Unit 30%)' },
				{ kind: 'key', name: 'Per Area (m²)', name_fr: 'Par surface (m²)', name_it: 'Per superficie (m²)', name_en: 'Per Area (m²)' },
				{ kind: 'key', name: 'Per Rooms', name_fr: 'Par pièce', name_it: 'Per locali', name_en: 'Per Room' },
				{ kind: 'key', name: 'Per Unit', name_fr: 'Par logement', name_it: 'Per unità', name_en: 'Per Unit' },
				{ kind: 'profile', name: 'Heating Mittelland', name_fr: 'Chauffage Plateau', name_it: 'Riscaldamento Altipiano', name_en: 'Heating Swiss Plateau' },
				{ kind: 'profile', name: 'Heating Mountain', name_fr: 'Chauffage région de montagne', name_it: 'Riscaldamento Montagna', name_en: 'Heating Mountain' }
			]);
			// UBIQUITOUS_LANGUAGE.md writes «70 %»; the key is not part of a KI prompt, unlike the categories' names
			expect(await query(name, `SELECT name_de FROM distribution_keys WHERE name = 'Heating (Area 70% / Unit 30%)'`)).toEqual([
				{ name_de: 'Heizung (Fläche 70\u00a0% / Einheit 30\u00a0%)' }
			]);
			// The KI prompt names the categories by `name` and `name_de` (V-9 of 461-fachreview-1): they stay
			expect(await query(name, `SELECT name, name_de FROM categories ORDER BY name`)).toEqual(germanBefore);
		});

		it('lässt einen Namen, den der Vermieter geändert hat, wie er ist', async () => {
			const name = await beforeNames();
			await query(name, `UPDATE categories SET name_fr = 'Mon concierge' WHERE name = 'Caretaker'`);
			await query(name, `UPDATE distribution_keys SET name_en = 'By rooms' WHERE name = 'Per Rooms'`);

			await migrate(`${server}/${name}`, migrations);

			expect(await query(name, `SELECT name_fr, name_it FROM categories WHERE name = 'Caretaker'`)).toEqual([
				{ name_fr: 'Mon concierge', name_it: 'Custode' }
			]);
			expect(await query(name, `SELECT name_fr, name_en FROM distribution_keys WHERE name = 'Per Rooms'`)).toEqual([
				{ name_fr: 'Par pièce', name_en: 'By rooms' }
			]);
		});
	});
});

