import { beforeAll, describe, expect, it } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { env } from '../../tests/mocks/env';
import { verifiedAuthTime } from '$lib/server/oauth';

// #1500: the sign-in time of a session comes from the provider's signed id_token, never from our own clock
let provider: CryptoKeyPair;
let stranger: CryptoKeyPair;
beforeAll(async () => {
	provider = await generateKeyPair('RS256');
	stranger = await generateKeyPair('RS256');
	env.OAUTH_GOOGLE_CLIENT_ID = 'client-1';
});

const idToken = (
	claims: Record<string, unknown>,
	{
		signWith = () => provider.privateKey,
		audience = 'client-1',
		issuer = 'https://accounts.google.com'
	} = {}
) =>
	new SignJWT(claims)
		.setProtectedHeader({ alg: 'RS256' })
		.setIssuer(issuer)
		.setAudience(audience)
		.setIssuedAt()
		.setExpirationTime('5m')
		.sign(signWith());
const timeOf = async (token: Promise<string> | string | undefined, askedAgain = false) =>
	verifiedAuthTime(await token, 'google', provider.publicKey, askedAgain);

describe('Zeit der Anmeldung aus dem id_token', () => {
	it('nimmt auth_time eines Tokens, das der Anbieter signiert hat', async () => {
		expect(await timeOf(idToken({ auth_time: 1_700_000_000 }))).toBe(1_700_000_000);
	});

	it('kennt keine Zeit, wenn das Token keine auth_time nennt oder fehlt', async () => {
		expect(await timeOf(idToken({}))).toBeUndefined();
		expect(await timeOf(undefined)).toBeUndefined();
	});

	it('traut einem Token nicht, das ein anderer signiert hat', async () => {
		expect(
			await timeOf(idToken({ auth_time: 1_700_000_000 }, { signWith: () => stranger.privateKey }))
		).toBeUndefined();
	});

	it('traut einem Token nicht, das für eine andere Anwendung oder von einem anderen Aussteller ist', async () => {
		expect(
			await timeOf(idToken({ auth_time: 1_700_000_000 }, { audience: 'client-2' }))
		).toBeUndefined();
		expect(
			await timeOf(idToken({ auth_time: 1_700_000_000 }, { issuer: 'https://boese.example' }))
		).toBeUndefined();
	});

	// #1652: Microsoft may send no auth_time; for a sign-in asked for again the token just issued is the proof
	it('nimmt bei einer erneut verlangten Anmeldung ohne auth_time die Ausstellzeit des Tokens', async () => {
		const before = Math.floor(Date.now() / 1000);
		const at = await timeOf(idToken({}), true);
		expect(at).toBeGreaterThanOrEqual(before - 1);
		expect(at).toBeLessThanOrEqual(before + 5);
	});

	it('nimmt ohne erneut verlangte Anmeldung die Ausstellzeit nicht als Anmeldezeit', async () => {
		expect(await timeOf(idToken({}))).toBeUndefined();
	});

	it('nimmt die Ausstellzeit nicht von einem fremden Aussteller', async () => {
		expect(await timeOf(idToken({}, { issuer: 'https://boese.example' }), true)).toBeUndefined();
	});

	it('traut keiner auth_time, die keine Zahl ist', async () => {
		expect(await timeOf(idToken({ auth_time: 'jetzt' }))).toBeUndefined();
	});
});
