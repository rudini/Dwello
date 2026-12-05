/**
 * A self-hosted install (docker-compose.prod.yml with the .env from .env.example) passes the mail settings
 * to the backend container; without them no e-mail reaches a tenant (#568)
 */

import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(import.meta.dir, '../../..');
const compose = readFileSync(join(root, 'docker-compose.prod.yml'), 'utf8');
const backendService = compose.slice(compose.indexOf('\n  backend:'), compose.indexOf('\n  restore:'));
const frontendService = compose.slice(compose.indexOf('\n  frontend:'), compose.indexOf('\n  backend:'));
const postgresService = compose.slice(compose.indexOf('\n  postgres:'), compose.indexOf('\n  ollama:'));
const envExample = readFileSync(join(root, '.env.example'), 'utf8');

// Every variable the mail module reads that .env.example documents (commented-out ones included)
const mailDir = join(import.meta.dir, '../mail');
const mailKeys = [
	...new Set(
		readdirSync(mailDir)
			.flatMap((file) => [...readFileSync(join(mailDir, file), 'utf8').matchAll(/env(?:\.|, ')([A-Z_]+)/g)])
			.map((match) => match[1])
	)
].filter((key) => new RegExp(`^#? ?${key}=`, 'm').test(envExample));

describe('Installation mit docker-compose.prod.yml', () => {
	// #718, PR #940 (Copilot): `up -d --build` rebuilds the backend; the restore must run that same image, not an older one
	it('lässt die Wiederherstellung mit dem Image des Backends laufen', () => {
		const restoreService = compose.slice(compose.indexOf('\n  restore:'), compose.indexOf('\n  postgres:'));
		const image = (service: string) => service.match(/\n {4}image: (\S+)/)?.[1];
		expect(image(backendService)).toBeDefined();
		expect(image(restoreService)).toBe(image(backendService));
	});

	it('kennt die Mail-Einstellungen aus .env.example', () => {
		expect(mailKeys).toEqual(expect.arrayContaining(['MAIL_TRANSPORT', 'MAIL_FROM', 'SMTP_HOST', 'RESEND_API_KEY']));
	});

	it('gibt dem Backend jede Mail-Einstellung aus der .env weiter', () => {
		const missing = mailKeys.filter((key) => !backendService.includes(`- ${key}=\${${key}`));
		expect(missing).toEqual([]);
	});

	// #1527 (code review 1527-1 C-1): the backend gives a demo visitor (ALLOWED_EMAILS=*) the role Verwalter, not
	// Administrator; it reads the list itself. compose.yaml (the published images) and the demo (on top of this file) too
	it.each(['docker-compose.prod.yml', 'compose.yaml'])('gibt in %s ALLOWED_EMAILS auch dem Backend weiter', (file) => {
		const text = readFileSync(join(root, file), 'utf8');
		const after = text.slice(text.indexOf('\n  backend:') + 1);
		const backend = after.slice(0, after.search(/\n {2}[a-z]/)); // up to the next service
		expect(backend).toContain('- ALLOWED_EMAILS=${ALLOWED_EMAILS:-}');
	});

	it('lässt den SMTP-Port ohne Angabe auf 587, nicht auf 0', () => {
		expect(backendService).toContain('- SMTP_PORT=${SMTP_PORT:-587}');
	});

	// #576: a copied .env signs in with a Konto mit Passwort; Google only when the Betreiber fills in its values, and
	// a placeholder client would show a Google button that cannot work and make ALLOWED_EMAILS required
	it('richtet in .env.example keinen Anbieter mit Platzhaltern ein', () => {
		expect(envExample).not.toMatch(/^OAUTH_(GOOGLE|MICROSOFT)_CLIENT_ID=./m);
	});

	// code review 576 C-3: without ORIGIN, adapter-node takes every request for https, refuses the sign-in form
	// sent over http (SvelteKit's origin check) and never shows the hint on an unencrypted connection
	// #577: a fresh installation starts without a .env to fill in; the keys come from the volume init-secrets.sh fills
	it('erzeugt die Schlüssel vor dem Start, statt sie in der .env zu verlangen', () => {
		const secretsService = compose.slice(compose.indexOf('\n  secrets:'), compose.indexOf('\n  frontend:'));
		expect(secretsService).toContain('docker/init-secrets.sh');
		for (const service of [frontendService, backendService, postgresService])
			expect(service).toContain('condition: service_completed_successfully');
		expect(compose).not.toMatch(/JWT_SECRET=\$\{JWT_SECRET\}/);
		expect(postgresService).toContain('POSTGRES_PASSWORD_FILE: /run/dwello/db_password');
		expect(frontendService).toContain('cat /run/dwello/jwt_secret');
		expect(backendService).toContain('cat /run/dwello/db_password');
		expect(backendService).toContain('cat /run/dwello/encryption_key');
	});

	it('verlangt in .env.example keinen Wert mehr', () => {
		expect(envExample).not.toMatch(/^(JWT_SECRET|POSTGRES_PASSWORD|ALLOWED_EMAILS)=/m);
	});

	it('nennt dem Frontend die Adresse, unter der Dwello geöffnet wird', () => {
		expect(frontendService).toContain('- ORIGIN=${PUBLIC_APP_URL:-http://localhost:3000}');
	});
});

// #580: ohne LLM_* in der .env wählt der Liegenschaftsverwalter die KI im Browser; ein Standardwert in der Compose-Datei
// würde sie für jede Installation als «vom Betreiber festgelegt» sperren
describe('KI einer Installation mit docker-compose.prod.yml', () => {
	const llmLines = backendService.split('\n').filter((line) => /- LLM_(?!LOCAL_URL)/.test(line));

	it('setzt keine LLM_*-Variable, die der Betreiber nicht in die .env schreibt', () => {
		expect(llmLines.length).toBeGreaterThan(0);
		expect(llmLines.filter((line) => !/=\$\{(LLM_[A-Z_]+):-\}$/.test(line.trim()))).toEqual([]);
	});

	it('findet die lokale KI im Container ollama', () => {
		expect(backendService).toContain('- LLM_LOCAL_URL=http://ollama:11434/v1');
	});
});

// #719, #753, #747: only the web app is reachable from outside; Docker's published ports bypass the host firewall
describe('Erreichbarkeit einer Installation', () => {
	const services = [...compose.matchAll(/^ {2}(\w[\w-]*):\n((?: {4}.*\n|\s*\n)*)/gm)].map(([, name, body]) => ({
		name,
		ports: /^ {4}ports:/m.test(body)
	}));

	it('veröffentlicht nur den Port der Web-App', () => {
		expect(services.map(({ name }) => name)).toEqual(expect.arrayContaining(['frontend', 'backend', 'postgres', 'ollama']));
		expect(services.filter(({ ports }) => ports).map(({ name }) => name)).toEqual(['frontend']);
	});

	it('nutzt eine feste Version der lokalen KI', () => {
		expect(compose).toMatch(/image: ollama\/ollama:\d+\.\d+\.\d+\n/);
	});

	// #732: the proxy in front must let the upload limit of the web app through; nginx refuses more than 1 MB by default
	it('nennt für einen anderen Reverse Proxy die Grenze der Web-App, statt einen auskommentierten nginx anzubieten', () => {
		const limit = readFileSync(join(root, 'Dockerfile'), 'utf8').match(/BODY_SIZE_LIMIT=(\d+)M/)?.[1];
		const installation = readFileSync(join(root, 'docs/installation.md'), 'utf8');
		expect(compose).not.toMatch(/nginx/i);
		expect(installation).toContain(`client_max_body_size ${limit}m`);
	});
});

// The demo (deploy/demo) adds to docker-compose.prod.yml; since #577 Postgres reads its password from the key volume
describe('Demo mit deploy/demo/docker-compose.yml', () => {
	const demo = readFileSync(join(root, 'deploy/demo/docker-compose.yml'), 'utf8');
	const service = (name: string) => demo.slice(demo.indexOf(`\n  ${name}:`) + 1).split(/\n {2}\w/)[0];

	it('gibt Postgres kein POSTGRES_PASSWORD neben der Passwort-Datei, sonst startet die Datenbank nicht', () => {
		expect(service('postgres')).not.toContain('POSTGRES_PASSWORD');
		expect(service('secrets')).toContain('POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?');
	});

	// the backend's own command sets DATABASE_URL from the key volume; «compose run … sh -c» replaces that command
	it('gibt dem nächtlichen Reset die Datenbank aus der Passwort-Datei', () => {
		const reset = readFileSync(join(root, 'deploy/demo/reset-demo.sh'), 'utf8');
		expect(reset).toContain('export DATABASE_URL=postgresql://dwello:$(cat /run/dwello/db_password)@postgres:5432/dwello');
	});

	// #675 (fach review R-1): a Sicherung would keep the visitors' data for up to 12 months, past the nightly reset
	it('legt in der Demo keine Sicherungen an', () => {
		expect(service('backend')).toMatch(/^\s+- BACKUP_DIR=$/m);
	});

	// #1170: the privacy statement names the controller and the demo notice its contact (Art. 19 Abs. 2 lit. a DSG)
	it('startet die Demo nicht ohne Namen und Kontakt des Betreibers', () => {
		expect(service('frontend')).toContain('- OPERATOR_NAME=${OPERATOR_NAME:?');
		expect(service('frontend')).toContain('- OPERATOR_CONTACT=${OPERATOR_CONTACT:?');
	});

	// #1372: on the demo every Google account signs in; the operator's LLM_* lock keeps visitors from choosing the address
	it('legt die KI der Demo fest, so dass Besucher keine Adresse der KI wählen', () => {
		const settings = readFileSync(join(root, 'deploy/demo/.env.example'), 'utf8');
		expect(settings).toMatch(/^LLM_ENABLED=true$/m);
	});
});
