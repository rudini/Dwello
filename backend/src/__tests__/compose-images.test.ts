/**
 * Installation without a clone (#578, decided in #497): compose.yaml starts Dwello from the images each release
 * publishes, one file to download; it is docker-compose.prod.yml without the build
 */

import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';

type Service = { image?: string; command?: string[]; build?: unknown; ports?: string[]; volumes?: string[]; configs?: unknown; profiles?: string[]; environment?: string[]; networks?: string[] };
type Compose = { name?: string; version?: string; services: Record<string, Service>; networks?: Record<string, { internal?: boolean }>; configs?: Record<string, { content: string }> };

const root = join(import.meta.dir, '../../..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const published = Bun.YAML.parse(read('compose.yaml')) as Compose;
const built = Bun.YAML.parse(read('docker-compose.prod.yml')) as Compose;

const IMAGE = (part: string) => `ghcr.io/rudini/dwello-${part}:\${DWELLO_VERSION:-latest}`;

describe('Installation mit compose.yaml', () => {
	it('nutzt nur fertige Images und baut nichts', () => {
		expect(Object.values(published.services).filter((service) => service.build)).toEqual([]);
		expect(published.services.frontend.image).toBe(IMAGE('frontend'));
		expect(published.services.backend.image).toBe(IMAGE('backend'));
		// the restore runs the backend's image of the same version (#718)
		expect(published.services.restore.image).toBe(IMAGE('backend'));
	});

	// one file to download: the script that makes the keys comes inside it, not from a clone
	it('bringt das Skript für die Schlüssel mit, gleich wie docker/init-secrets.sh', () => {
		const script = published.configs!['init-secrets'].content.replaceAll('$$', '$');
		expect(script).toBe(read('docker/init-secrets.sh'));
		// ./backups is the data folder Docker makes next to the file; no mount needs a file of the clone
		expect(published.services.secrets.volumes!.filter((volume) => volume.includes('init-secrets'))).toEqual([]);
	});

	// #1502: a service sees the key it reads, not the others; the backend keeps the whole set
	it('gibt jedem Dienst nur das Volume mit seinem Schlüssel', () => {
		const secretVolumes = (compose: Compose) =>
			Object.fromEntries(
				Object.entries(compose.services)
					.map(([name, service]) => [name, (service.volumes ?? []).filter((volume) => volume.includes('dwello_secrets')).map((volume) => volume.replace(/:ro$/, '').split(':')[0])])
					.filter(([, volumes]) => volumes.length)
			);
		const expected = {
			frontend: ['dwello_secrets_frontend'],
			backend: ['dwello_secrets'],
			postgres: ['dwello_secrets_postgres'],
			restore: ['dwello_secrets']
		};
		expect(secretVolumes(built)).toEqual({ secrets: ['dwello_secrets', 'dwello_secrets_frontend', 'dwello_secrets_postgres', 'dwello_secrets_updater'], ...expected });
		expect(secretVolumes(published)).toEqual({ secrets: ['dwello_secrets', 'dwello_secrets_frontend', 'dwello_secrets_postgres', 'dwello_secrets_updater'], ...expected, updater: ['dwello_secrets_updater'] });
		expect(published.services.secrets.command).toEqual(['sh', '/init-secrets.sh', '/run/dwello', '/pgdata', '/backups', '/run/dwello-frontend', '/run/dwello-postgres', '/run/dwello-updater']);
		expect(built.services.secrets.command).toEqual(published.services.secrets.command);
	});

	// a folder other than «Dwello» keeps the volumes of an installation from a clone
	it('heisst wie eine Installation aus dem Klon, damit die Daten bleiben', () => {
		expect(published.name).toBe('dwello');
	});

	it('veröffentlicht ohne HTTPS nur den Port der Web-App', () => {
		const withPorts = Object.entries(published.services).filter(([, service]) => service.ports && !service.profiles);
		expect(withPorts.map(([name, service]) => [name, service.ports])).toEqual([['frontend', ['${DWELLO_BIND:-127.0.0.1}:3000:3000']]]);
	});

	// #722: on a server, HTTPS comes with the file: COMPOSE_PROFILES=https and the domain in .env start Caddy, which gets
	// and renews the certificate itself, as in deploy/demo
	it('bringt mit dem Profil https einen Caddy mit, der das Zertifikat für die Domain holt', () => {
		const caddy = published.services.caddy;
		expect(caddy.profiles).toEqual(['https']);
		expect(caddy.ports).toEqual(['80:80', '443:443']);
		// a required variable («:?») would stop every installation without the profile: Compose reads all services
		expect(caddy.environment).toContain('DWELLO_DOMAIN=${DWELLO_DOMAIN:-}');
		const caddyfile = published.configs!.caddyfile.content.replaceAll('$$', '$');
		expect(caddyfile).toContain('{$DWELLO_DOMAIN} {');
		expect(caddyfile).toContain('reverse_proxy frontend:3000');
	});

	// #1436: HSTS also covers the subdomains, in the Caddy of an installation and of the demo
	it('verlangt HTTPS auch für die Subdomains der Domain', () => {
		const hsts = 'header Strict-Transport-Security "max-age=31536000; includeSubDomains"';
		expect(published.configs!.caddyfile.content).toContain(hsts);
		expect(read('deploy/demo/Caddyfile')).toContain(hsts);
	});

	// #578 CI: busybox wget took «localhost» as ::1 and the web app listens on 0.0.0.0 only, so the frontend stayed unhealthy
	it('prüft die Web-App über 127.0.0.1, wo sie lauscht', () => {
		const checks = [
			(published.services.frontend as { healthcheck: { test: string[] } }).healthcheck.test.join(' '),
			(built.services.frontend as { healthcheck: { test: string[] } }).healthcheck.test.join(' '),
			read('Dockerfile').match(/HEALTHCHECK[^\n]*\n[^\n]*/)![0]
		];
		for (const check of checks) expect(check).toContain('http://127.0.0.1:3000/health');
	});

	// #945: Paraglide fails when the frontend is built under QEMU for arm64; its build is JavaScript and the server loads
	// no native code (pdf.js, with its optional canvas binary, runs in the browser), so only the last stage is per platform
	it('baut das Frontend auf der Plattform des Runners und nur die Laufzeit für jede Zielplattform', () => {
		const stages = [...read('Dockerfile').matchAll(/^FROM (.+) AS (\S+)$/gm)].map(([, from, name]) => [name, from]);
		expect(stages).toEqual([
			['bun', '--platform=$BUILDPLATFORM oven/bun:1-alpine'],
			['deps', '--platform=$BUILDPLATFORM node:26-alpine'],
			['prod-deps', 'deps'],
			['builder', '--platform=$BUILDPLATFORM node:26-alpine'],
			['runner', 'node:26-alpine']
		]);
		expect(read('Dockerfile')).not.toContain('COPY --from=oven/bun');
	});

	// docker-compose.prod.yml stays for installations from a clone: both start the same Dwello
	it('startet dieselben Dienste mit denselben Einstellungen wie docker-compose.prod.yml', () => {
		// a service of a profile (Caddy, #722) is compose.yaml's own: deploy/demo/ brings its own Caddy for the clone, which
		// would inherit the profile if docker-compose.prod.yml had one
		// #1453: the update of the published images is compose.yaml's own; a clone updates with git pull
		const forUpdates = /^(UPDATER_URL|DWELLO_VERSION|DWELLO_RELEASES)=/;
		const same = ({ services }: Compose) =>
			Object.fromEntries(
				Object.entries(services)
					.filter(([name, service]) => !service.profiles && !['updater', 'socket-proxy'].includes(name))
					.map(([name, { image, build: _build, volumes, configs: _configs, environment, ...rest }]) => [
					name,
					{
						...rest,
						image: name === 'secrets' || /dwello/.test(image ?? '') ? undefined : image,
						volumes: volumes?.filter((volume) => !volume.includes('init-secrets')),
						environment: Array.isArray(environment) ? environment.filter((entry) => !forUpdates.test(entry)) : environment
					}
				])
			);
		expect(same(published)).toEqual(same(built));
	});

	// #1453, #1499: only the socket proxy holds the Docker socket; the update service asks it over a network of the two
	it('gibt nur dem Socket-Proxy den Docker-Socket, und dem Update-Dienst nur dessen Containers und Images', () => {
		const withSocket = Object.entries(published.services).filter(([, service]) => service.volumes?.some((volume) => volume.includes('docker.sock')));
		expect(withSocket.map(([name]) => name)).toEqual(['socket-proxy']);
		const proxy = published.services['socket-proxy'];
		expect(proxy.image).toMatch(/^tecnativa\/docker-socket-proxy:v[\d.]+@sha256:[0-9a-f]{64}$/);
		expect([...proxy.environment!].sort()).toEqual(['CONTAINERS=1', 'IMAGES=1', 'POST=1']);
		expect(proxy.ports).toBeUndefined();
		// it must run whenever the update service does: no profile, restarted, waited for
		expect(proxy.profiles).toBeUndefined();
		expect((proxy as { restart?: string }).restart).toBe('unless-stopped');
		expect(Object.keys((published.services.updater as { depends_on?: Record<string, unknown> }).depends_on ?? {})).toContain('socket-proxy');
		expect(proxy.networks).toEqual(['dwello-docker']);
		// nobody else on that network reaches the unauthenticated proxy
		const onDocker = Object.entries(published.services).filter(([, service]) => service.networks?.includes('dwello-docker')).map(([name]) => name).sort();
		expect(onDocker).toEqual(['socket-proxy', 'updater']);
		expect(published.services.updater.networks).toContain('dwello-docker');
		expect(published.services.updater.environment).toContain('DOCKER_URL=http://socket-proxy:2375');
		expect(published.networks!['dwello-docker'].internal).toBe(true);
		expect(published.services.updater.image).toBe(IMAGE('backend'));
		expect(published.services.updater.ports).toBeUndefined();
		// code review update-1 C-1: the backend image says PORT=3001; the service listens where UPDATER_URL points, and the
		// image's health check of the backend does not judge it
		expect(published.services.updater.environment).toContain('PORT=3002');
		expect((published.services.updater as { healthcheck?: { disable?: boolean } }).healthcheck).toEqual({ disable: true });
		expect(published.services.backend.environment).toContain('DWELLO_VERSION=${DWELLO_VERSION:-}');
		expect(published.services.backend.environment).toContain('UPDATER_URL=http://updater:3002');
		expect(built.services.backend.environment).toContain('DWELLO_RELEASES=');
		expect(read('backend/Dockerfile')).toContain('ENV DWELLO_RELEASES=https://api.github.com/repos/rudini/Dwello/releases/latest');
	});
});
