/**
 * The KI set in the browser (#580): the local KI, a provider or none. The operator's LLM_* variables take precedence
 * and lock it («vom Betreiber festgelegt»). A provider is saved only with its name, country and the confirmed
 * checklist, which the privacy statement needs (Art. 19 DSG); its API key is stored only encrypted with the
 * installation's ENCRYPTION_KEY, never sent back and never sent to another address (domain review 580 F-13, F-16).
 * Every change goes into the Protokoll (F-4).
 */

import { lookup as dnsLookup } from 'node:dns/promises';
import { llmConfig, onOperatorServer } from '../config/llm';
import { db } from '../db/connection';
import { kiSettings } from '../db/schema';
import { recordAudit } from './audit-log.service';
import { CodedError } from './coded-error';
import { loadModel, modelStarted } from './ki-model.service';

type Mode = 'local' | 'provider' | 'none';

/** The KI the next request goes to */
export type Ki = {
	mode: Mode;
	baseUrl: string;
	apiKey: string;
	model: string;
	provider: string;
	providerCountry: string;
	byOperator: boolean;
};

export type KiInput = {
	mode: Mode;
	baseUrl?: string;
	apiKey?: string;
	model?: string;
	provider?: string;
	providerCountry?: string;
	confirmed?: boolean;
};

// a short key weakens the derived one: refused at start, as JWT_SECRET (config/jwt.ts, #1437)
export function checkEncryptionKey(env: Record<string, string | undefined> = process.env) {
	if (env.ENCRYPTION_KEY && env.ENCRYPTION_KEY.length < 32)
		throw new Error('ENCRYPTION_KEY must be at least 32 characters long');
}

// AES-256-GCM with a key derived from ENCRYPTION_KEY (docker/init-secrets.sh makes it); «iv.ciphertext» in base64
const secretKey = async () => {
	const secret = process.env.ENCRYPTION_KEY;
	if (!secret) return null;
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
	return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
};
const base64 = (bytes: ArrayBuffer | Uint8Array) =>
	Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString('base64');

async function encrypt(text: string) {
	const key = await secretKey();
	if (!key)
		throw new CodedError(
			'KI_ENCRYPTION_KEY_MISSING',
			'Der Server hat keinen Schlüssel zum Verschlüsseln.'
		);
	const iv = crypto.getRandomValues(new Uint8Array(12));
	return `${base64(iv)}.${base64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)))}`;
}

/** The stored key, or '' when it cannot be read (another ENCRYPTION_KEY, e.g. after a restore without the keys) */
async function decrypt(stored: string | null) {
	if (!stored) return '';
	const [iv, data] = stored.split('.').map((part) => Buffer.from(part, 'base64'));
	try {
		const key = await secretKey();
		if (!key) throw new Error('ENCRYPTION_KEY missing');
		return new TextDecoder().decode(
			await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
		);
	} catch (error) {
		console.warn('[ki] Der gespeicherte API-Schlüssel lässt sich nicht entschlüsseln', {
			error: String(error)
		});
		return '';
	}
}

const stored = async () => (await db.select().from(kiSettings))[0];

const fromOperator = (mode: Mode): Ki => {
	const { baseUrl, apiKey, model, provider, providerCountry, byOperator } = llmConfig;
	return { mode, baseUrl, apiKey, model, provider, providerCountry, byOperator };
};

/** The KI of the operator when set, else the one saved in the browser */
export async function currentKi(): Promise<Ki> {
	if (llmConfig.byOperator)
		return fromOperator(llmConfig.enabled ? (onOperatorServer(llmConfig.baseUrl) ? 'local' : 'provider') : 'none');
	// nothing saved yet: the local KI under LLM_LOCAL_URL, on the server as the start checked (code review 580 C-1,
	// domain review 580 F-23)
	const row = await stored();
	if (!row) return fromOperator(llmConfig.enabled ? 'local' : 'none');
	if (row.mode !== 'provider') return fromOperator(row.mode);
	return {
		mode: 'provider',
		baseUrl: row.baseUrl!,
		apiKey: await decrypt(row.apiKeyEncrypted),
		model: row.model!,
		provider: row.provider!,
		providerCountry: row.providerCountry!,
		byOperator: false
	};
}

/** Who receives invoice data, as the privacy statement names it; null for the local KI and for none */
export async function kiRecipient() {
	const ki = await currentKi();
	return ki.mode === 'provider' ? { provider: ki.provider, country: ki.providerCountry } : null;
}

/** For the page «KI»: everything but the key */
export async function kiSettingsView() {
	const { apiKey, ...shown } = await currentKi();
	return { ...shown, apiKeyStored: apiKey !== '' };
}

const trim = (value = '') => value.trim();
const trimmed = (input: KiInput) => ({
	baseUrl: trim(input.baseUrl).replace(/\/$/, ''),
	apiKey: trim(input.apiKey),
	model: trim(input.model),
	provider: trim(input.provider),
	providerCountry: trim(input.providerCountry)
});

/** The key to send to `baseUrl`: the one entered, else the stored one, but only to the address it was saved for */
async function keyFor(baseUrl: string, entered: string) {
	if (entered) return entered;
	const row = await stored();
	if (row?.mode !== 'provider' || !row.apiKeyEncrypted) return '';
	if (row.baseUrl !== baseUrl)
		throw new CodedError(
			'KI_KEY_FOR_NEW_ADDRESS',
			'Für eine neue Adresse ist der API-Schlüssel erneut einzugeben.'
		);
	return decrypt(row.apiKeyEncrypted);
}

// The landlord's own network, which may answer over http (#580): private and loopback addresses and names without a
// dot, such as a compose service; a provider on the internet gets the key only over https (decided in #1372)
const OWN_NETWORK =
	/^((10|127)(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|\[::1\]|\[f[cd][\da-f]{2}:[^\]]*\]|[^.[]+)$/i;

// Dwello appends the path to the address itself: credentials, a query or a fragment in it would send the request
// elsewhere (#1372); the code says what does not fit (persona Anna 1372 P-1)
export function addressProblem(baseUrl: string) {
	const url = URL.parse(baseUrl);
	if (!url || !['http:', 'https:'].includes(url.protocol)) return 'KI_ADDRESS_INVALID';
	if (/[?#]/.test(baseUrl)) return 'KI_ADDRESS_SUFFIX';
	if (`${url.username}${url.password}`) return 'KI_ADDRESS_CREDENTIALS';
	if (isLinkLocal(url.hostname)) return 'KI_ADDRESS_INVALID';
	if (url.protocol === 'http:' && !OWN_NETWORK.test(url.hostname)) return 'KI_ADDRESS_NOT_HTTPS';
	return null;
}

// #1498: the cloud's metadata service (169.254.169.254) and other link-local or unspecified addresses are no KI provider,
// neither written as an address nor behind a name that resolves to one (the own network of #580 stays allowed)
const LINK_LOCAL = /^(169\.254(\.\d+){2}|0(\.\d+){3}|\[?fe[89ab][\da-f]:[^\]]*\]?|\[?::\]?|\[?::ffff:(169\.254|0)[.:][^\]]*\]?|\[?::(ffff:)?a9fe:[\da-f]{1,4}\]?)$/i; // also the hex form the URL parser makes of an IPv4-mapped address
export const isLinkLocal = (address: string) => LINK_LOCAL.test(address);

export type Lookup = (name: string) => Promise<{ address: string }[]>;
const dns: Lookup = (name) => dnsLookup(name, { all: true });

/** `unresolved`: what a name that does not resolve counts as (on saving it may be offline yet; before a request, refused) */
export async function resolvesToLinkLocal(hostname: string, lookup: Lookup = dns, unresolved = false) {
	return lookup(hostname.replace(/^\[|\]$/g, '')).then(
		(answers) => answers.some(({ address }) => isLinkLocal(address)),
		() => unresolved
	);
}

async function checkAddress(baseUrl: string) {
	const problem = addressProblem(baseUrl);
	const blocked = !problem && (await resolvesToLinkLocal(new URL(baseUrl).hostname));
	if (problem || blocked) throw new CodedError(problem ?? 'KI_ADDRESS_INVALID', 'Diese Adresse kann Dwello nicht verwenden.');
}

const locked = () => new CodedError('KI_SET_BY_OPERATOR', 'Die KI ist vom Betreiber festgelegt.');

export async function saveKiSettings(input: KiInput) {
	if (llmConfig.byOperator) throw locked();
	if (input.mode !== 'provider') {
		await db.transaction(async (tx) => {
			await tx.delete(kiSettings);
			await tx.insert(kiSettings).values({ mode: input.mode });
			await recordAudit('ki_setting_changed', { mode: input.mode }, tx);
		});
		// the local KI loads its model; any other choice ends a running download (code review 580 C-2)
		void loadModel({ ...llmConfig, local: input.mode === 'local' && llmConfig.enabled });
		await modelStarted();
		return kiSettingsView();
	}
	const values = trimmed(input);
	const missing = [
		...(['baseUrl', 'model', 'provider', 'providerCountry'] as const).filter(
			(field) => !values[field]
		),
		...(input.confirmed === true ? [] : ['confirmed'])
	];
	if (missing.length)
		throw new CodedError('KI_PROVIDER_INCOMPLETE', 'Es fehlen Angaben zum Anbieter der KI.', {
			missing: missing.join(',')
		});
	await checkAddress(values.baseUrl);
	const apiKey = await keyFor(values.baseUrl, values.apiKey);
	const apiKeyEncrypted = apiKey ? await encrypt(apiKey) : null;
	const { provider, providerCountry: country } = values;
	await db.transaction(async (tx) => {
		await tx.delete(kiSettings);
		await tx.insert(kiSettings).values({ mode: 'provider', ...values, apiKeyEncrypted });
		await recordAudit('ki_setting_changed', { mode: 'provider', provider, country }, tx);
	});
	void loadModel({ ...llmConfig, local: false });
	return kiSettingsView();
}

// «Verbindung prüfen» sends only this text and this image (a 1×1 PNG), never recorded data (domain review 580 F-3)
const CHECK_TEXT = 'Verbindungstest von Dwello: Antworten Sie nur mit OK.';
const CHECK_IMAGE =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Whether the entered provider answers, accepts the key and reads images; nothing is saved */
export async function checkKiConnection(
	input: KiInput
): Promise<{ result: 'ok' | 'wrong-key' | 'unreachable' | 'no-images' }> {
	if (llmConfig.byOperator) throw locked();
	const { baseUrl, model, apiKey: entered } = trimmed(input);
	await checkAddress(baseUrl);
	const apiKey = await keyFor(baseUrl, entered);
	let response: Response;
	try {
		response = await fetch(new URL('chat/completions', `${baseUrl}/`), {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				...(apiKey && { Authorization: `Bearer ${apiKey}` })
			},
			body: JSON.stringify({
				model,
				messages: [
					{
						role: 'user',
						content: [
							{ type: 'text', text: CHECK_TEXT },
							{ type: 'image_url', image_url: { url: CHECK_IMAGE } }
						]
					}
				]
			}),
			signal: AbortSignal.timeout(llmConfig.timeout),
			redirect: 'error'
		});
	} catch {
		return { result: 'unreachable' };
	}
	if ([401, 403].includes(response.status)) return { result: 'wrong-key' };
	if (response.ok) return { result: 'ok' };
	// only a refused request is about the image; a wrong address or model (404), no credit or too many requests, or a
	// server error say nothing about it (code review 580 C-7, domain review 580 F-24)
	return { result: response.status === 400 ? 'no-images' : 'unreachable' };
}
