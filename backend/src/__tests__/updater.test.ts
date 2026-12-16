/**
 * The update service (#1453): pulls the new images of frontend and backend and recreates both containers through the
 * Docker Engine API, the previous ones kept until the new ones are healthy; against a stand-in of that API
 */

import { describe, expect, it } from 'bun:test';
import { createUpdater, dockerEngine, updateRequests, updaterToken, type UpdateStatus } from '../updater/updater';

type Container = {
	Id: string;
	Name: string;
	Image: string;
	Config: Record<string, unknown>;
	HostConfig: Record<string, unknown>;
	NetworkSettings: { Networks: Record<string, { Aliases: string[] | null }> };
	State: { Running: boolean; Restarting: boolean; Health?: { Status: string } };
};

const IMAGE_DEFAULTS = { Env: ['PATH=/usr/bin', 'BUN_VERSION=1.2'], WorkingDir: '/app', User: 'bun', Entrypoint: ['docker-entrypoint.sh'], Labels: { 'org.opencontainers.image.source': 'x' } };

const TOKEN = updaterToken('k'.repeat(48));
/** A Docker Engine with the two Dwello containers; `health` decides how a started container ends up */
function fakeDocker(health: (name: string, image: string) => 'healthy' | 'exited' = () => 'healthy', pullFails = false) {
	const images: Record<string, string> = { 'ghcr.io/rudini/dwello-backend:latest': 'sha-old-b', 'ghcr.io/rudini/dwello-frontend:latest': 'sha-old-f' };
	const containers = new Map<string, Container>();
	const calls: string[] = [];
	let next = 0;
	for (const part of ['backend', 'frontend']) {
		const name = `dwello-${part}`;
		const image = `ghcr.io/rudini/dwello-${part}:latest`;
		containers.set(name, {
			Id: `old-${part}`,
			Name: `/${name}`,
			Image: images[image],
			Config: { ...IMAGE_DEFAULTS, Image: image, Hostname: `old-${part}`, Env: [...IMAGE_DEFAULTS.Env, `PORT=${part}`], Cmd: ['sh', '-c', part], Labels: { ...IMAGE_DEFAULTS.Labels, 'com.docker.compose.service': part } },
			HostConfig: { Binds: ['/home/landlord/dwello/backups:/backups'], RestartPolicy: { Name: 'unless-stopped' } },
			NetworkSettings: { Networks: { dwello_dwello: { Aliases: [name, part, `old-${part}`.slice(0, 12)] } } },
			State: { Running: true, Restarting: false, Health: { Status: 'healthy' } }
		});
	}
	const byRef = (ref: string) => containers.get(ref) ?? [...containers.values()].find((c) => c.Id === ref);
	const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

	async function docker(path: string, init: RequestInit = {}): Promise<Response> {
		const method = init.method ?? 'GET';
		const url = new URL(path, 'http://docker');
		calls.push(`${method} ${url.pathname}${url.search}`);
		const [, kind, ref, action] = url.pathname.split('/');
		if (kind === 'images' && ref === 'create') {
			const image = `${url.searchParams.get('fromImage')}:${url.searchParams.get('tag')}`;
			if (pullFails) return new Response('{"status":"Pulling"}\n{"error":"manifest unknown"}\n');
			images[image] = `sha-new-${image.includes('backend') ? 'b' : 'f'}`;
			return new Response('{"status":"Pulling"}\n{"status":"Downloaded newer image"}\n');
		}
		if (kind === 'images') return json({ Config: IMAGE_DEFAULTS });
		if (kind !== 'containers') return json({ message: 'unknown' }, 404);
		if (ref === 'create') {
			const name = url.searchParams.get('name')!;
			const body = JSON.parse(String(init.body));
			const id = `new-${++next}`;
			containers.set(name, { Id: id, Name: `/${name}`, Image: images[body.Image], Config: body, HostConfig: body.HostConfig, NetworkSettings: { Networks: {} }, State: { Running: false, Restarting: false } });
			return json({ Id: id }, 201);
		}
		const container = byRef(ref);
		if (!container) return json({ message: 'No such container' }, 404);
		const name = container.Name.slice(1);
		if (method === 'GET') return json(container);
		if (method === 'DELETE') {
			containers.delete(name);
			return new Response(null, { status: 204 });
		}
		if (action === 'stop') container.State = { Running: false, Restarting: false };
		if (action === 'start') {
			const ending = health(name, container.Image);
			container.State = ending === 'healthy' ? { Running: true, Restarting: false, Health: { Status: 'healthy' } } : { Running: false, Restarting: true };
		}
		if (action === 'rename') {
			// as Docker: a name in use is refused
			if (containers.has(url.searchParams.get('name')!)) return json({ message: 'Conflict' }, 409);
			containers.delete(name);
			container.Name = `/${url.searchParams.get('name')}`;
			containers.set(container.Name.slice(1), container);
		}
		return new Response(null, { status: 204 });
	}
	return { docker, containers, calls };
}

const withStart = (updater: ReturnType<typeof createUpdater>) => (updater.start(), updater);

const quick = { pollMs: 1, timeoutMs: { backend: 50, frontend: 50 } };

async function finished(updater: ReturnType<typeof createUpdater>): Promise<UpdateStatus> {
	while (!['done', 'failed'].includes(updater.status().state)) await Bun.sleep(1);
	return updater.status();
}

describe('Update-Dienst', () => {
	it('lädt die neuen Images, erstellt Backend und Frontend neu und entfernt die bisherigen Container', async () => {
		const engine = fakeDocker();
		const updater = createUpdater(engine.docker, quick);

		expect(updater.start()).toBe(true);
		expect(await finished(updater)).toEqual({ state: 'done' });

		expect(engine.containers.get('dwello-backend')!.Image).toBe('sha-new-b');
		expect(engine.containers.get('dwello-frontend')!.Image).toBe('sha-new-f');
		expect([...engine.containers.keys()].sort()).toEqual(['dwello-backend', 'dwello-frontend']);
		expect(engine.calls.filter((call) => call.includes('/images/create'))).toEqual([
			'POST /images/create?fromImage=ghcr.io%2Frudini%2Fdwello-backend&tag=latest',
			'POST /images/create?fromImage=ghcr.io%2Frudini%2Fdwello-frontend&tag=latest'
		]);
	});

	it('übernimmt die Einstellungen des Containers, aber nicht, was er vom bisherigen Image hatte', async () => {
		const engine = fakeDocker();
		await finished(withStart(createUpdater(engine.docker, quick)));

		const backend = engine.containers.get('dwello-backend')!;
		expect(backend.Config.Env).toEqual(['PORT=backend']);
		expect(backend.Config.Cmd).toEqual(['sh', '-c', 'backend']);
		expect(backend.Config.Hostname).toBeUndefined();
		expect(backend.Config.WorkingDir).toBeUndefined();
		expect(backend.Config.Labels).toEqual({ 'com.docker.compose.service': 'backend' });
		expect(backend.HostConfig).toEqual({ Binds: ['/home/landlord/dwello/backups:/backups'], RestartPolicy: { Name: 'unless-stopped' } });
		expect(backend.Config.NetworkingConfig).toEqual({ EndpointsConfig: { dwello_dwello: { Aliases: ['dwello-backend', 'backend'] } } });
	});

	// code review update-1 C-3: a previous container that cannot be removed is left, the new ones keep running
	it('lässt die neuen Container laufen, wenn ein bisheriger sich nicht entfernen lässt', async () => {
		const engine = fakeDocker();
		const docker: typeof engine.docker = (path, init) =>
			init?.method === 'DELETE' && path.includes('-previous') ? Promise.resolve(new Response('busy', { status: 500 })) : engine.docker(path, init);
		expect(await finished(withStart(createUpdater(docker, quick)))).toEqual({ state: 'done' });

		expect(engine.containers.get('dwello-backend')!.Image).toBe('sha-new-b');
		expect(engine.containers.get('dwello-frontend')!.Image).toBe('sha-new-f');
	});

	// fallback review of #1455: a previous container left by the last update does not block the next one
	it('räumt vor dem nächsten Update einen liegengebliebenen bisherigen Container weg', async () => {
		const engine = fakeDocker();
		let keep = true;
		const docker: typeof engine.docker = (path, init) =>
			keep && init?.method === 'DELETE' && path.includes('-previous') ? Promise.resolve(new Response('busy', { status: 500 })) : engine.docker(path, init);
		await finished(withStart(createUpdater(docker, quick)));
		keep = false;

		expect(await finished(withStart(createUpdater(docker, quick)))).toEqual({ state: 'done' });
		expect([...engine.containers.keys()].sort()).toEqual(['dwello-backend', 'dwello-frontend']);
	});

	it('startet die bisherigen Container wieder, wenn das neue Frontend nicht startet', async () => {
		const engine = fakeDocker((name, image) => (name === 'dwello-frontend' && image === 'sha-new-f' ? 'exited' : 'healthy'));
		expect(await finished(withStart(createUpdater(engine.docker, quick)))).toEqual({ state: 'failed', restore: false });

		expect(engine.containers.get('dwello-backend')).toMatchObject({ Id: 'old-backend', State: { Running: true } });
		expect(engine.containers.get('dwello-frontend')).toMatchObject({ Id: 'old-frontend', State: { Running: true } });
		expect([...engine.containers.keys()].sort()).toEqual(['dwello-backend', 'dwello-frontend']);
	});

	it('verlangt die Wiederherstellung, wenn auch das bisherige Backend nicht mehr startet', async () => {
		// the new backend migrated the database and failed after it; the previous one refuses the newer database
		const engine = fakeDocker((name) => (name === 'dwello-backend' ? 'exited' : 'healthy'));
		expect(await finished(withStart(createUpdater(engine.docker, quick)))).toEqual({ state: 'failed', restore: true });
	});

	it('ändert nichts, wenn ein Image nicht geladen werden kann', async () => {
		const engine = fakeDocker(undefined, true);
		expect(await finished(withStart(createUpdater(engine.docker, quick)))).toEqual({ state: 'failed', restore: false });

		expect(engine.calls.filter((call) => !call.startsWith('GET') && !call.includes('/images/create'))).toEqual([]);
	});

	it('startet kein zweites Update, solange eines läuft', () => {
		const updater = createUpdater(fakeDocker().docker, quick);
		expect(updater.start()).toBe(true);
		expect(updater.start()).toBe(false);
		expect(updater.status().state).toBe('pulling');
	});

	it('nimmt den Auftrag über HTTP an und meldet den Stand', async () => {
		const handle = updateRequests(createUpdater(fakeDocker().docker, quick), TOKEN);
		const send = (method: string, path: string) =>
			handle(new Request(`http://updater${path}`, { method, headers: { authorization: `Bearer ${TOKEN}` } }));

		expect((await send('POST', '/update')).status).toBe(202);
		expect((await send('POST', '/update')).status).toBe(409);
		expect(await (await send('GET', '/status')).json()).toEqual({ state: 'pulling' });
		expect((await send('GET', '/other')).status).toBe(404);
	});

	// #1499: a container on the network that is not the backend can start no update and read no status
	it('verlangt für den Auftrag den Schlüssel des Backends; den Stand kennt auch die Web-App ohne Schlüssel', async () => {
		const updater = createUpdater(fakeDocker().docker, quick);
		const handle = updateRequests(updater, TOKEN);
		const wrong = [undefined, 'Bearer falsch', `Bearer ${TOKEN}x`, TOKEN, `Basic ${TOKEN}`];

		for (const authorization of wrong) {
			const headers = authorization ? { authorization } : undefined;
			expect((await handle(new Request('http://updater/update', { method: 'POST', headers }))).status).toBe(401);
		}
		expect(updater.status().state).toBe('idle');
		expect((await handle(new Request('http://updater/status'))).status).toBe(200);
	});

	it('leitet den Schlüssel aus dem Verschlüsselungsschlüssel der Installation ab', () => {
		expect(updaterToken('a'.repeat(48))).toMatch(/^[0-9a-f]{64}$/);
		expect(updaterToken('a'.repeat(48))).not.toBe(updaterToken('b'.repeat(48)));
		expect(updaterToken('a'.repeat(48))).not.toContain('a'.repeat(48));
	});

	// #1499: compose.yaml puts a socket proxy between the updater and the Docker socket, so the updater asks it over HTTP
	it('fragt eine Docker-Adresse über HTTP, ohne Socket', async () => {
		const seen: string[] = [];
		const proxy = Bun.serve({ port: 0, fetch: (request) => (seen.push(`${request.method} ${new URL(request.url).pathname}`), Response.json({ ok: true })) });
		try {
			const docker = dockerEngine(`http://127.0.0.1:${proxy.port}`);
			expect(await (await docker('/containers/dwello-backend/json')).json()).toEqual({ ok: true });
			await docker('/containers/dwello-backend/stop', { method: 'POST' });
			expect(seen).toEqual(['GET /containers/dwello-backend/json', 'POST /containers/dwello-backend/stop']);
		} finally {
			proxy.stop(true);
		}
	});

	// installations with the compose.yaml of before the proxy have no DOCKER_URL
	it('nimmt ohne Docker-Adresse den Socket', async () => {
		const socket = `/tmp/updater-test-${crypto.randomUUID()}.sock`;
		const engine = Bun.serve({ unix: socket, fetch: (request) => Response.json({ path: new URL(request.url).pathname }) });
		try {
			for (const url of [undefined, '']) expect(await (await dockerEngine(url, socket)('/containers/x/json')).json()).toEqual({ path: '/containers/x/json' });
		} finally {
			engine.stop(true);
		}
	});
});
