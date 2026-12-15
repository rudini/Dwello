/**
 * OAuth Provider Integration
 * Handles the OAuth 2.0 flow for Google (#1686: no Microsoft, whose address Dwello cannot rely on)
 */

import { env } from '$env/dynamic/private';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey, type CryptoKey, type KeyObject } from 'jose';
import type { JwtPayload } from './auth';

export type OAuthProvider = 'google';

interface OAuthTokenResponse {
	access_token: string;
	token_type: string;
	expires_in: number;
	refresh_token?: string;
	scope?: string;
	id_token?: string;
}

interface GoogleUserProfile {
	id: string;
	email: string;
	verified_email: boolean;
	name: string;
	given_name?: string;
	family_name?: string;
}

/**
 * OAuth provider configurations
 */
const providerConfigs = {
	google: {
		authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
		tokenUrl: 'https://oauth2.googleapis.com/token',
		userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
		scopes: ['openid', 'email', 'profile']
	}
};

/**
 * Get OAuth client credentials for a provider
 */
function getClientCredentials(): {
	clientId: string;
	clientSecret: string;
	redirectUri: string;
} {
	return {
		clientId: env.OAUTH_GOOGLE_CLIENT_ID || '',
		clientSecret: env.OAUTH_GOOGLE_CLIENT_SECRET || '',
		redirectUri: env.OAUTH_GOOGLE_REDIRECT_URI || ''
	};
}

/**
 * Validate provider credentials are configured
 */
export function validateProviderConfig(_provider: OAuthProvider): boolean {
	const creds = getClientCredentials();
	return !!(creds.clientId && creds.clientSecret && creds.redirectUri);
}

/**
 * Generate OAuth authorization URL
 * @param provider OAuth provider
 * @param state CSRF protection state parameter
 * @returns Authorization URL to redirect user to
 */
/** `again`: a new sign-in at the provider, not the session the browser still holds there (#718: a new
 * Wiederherstellungscode) */
export function generateOAuthUrl(provider: OAuthProvider, state: string, { again = false } = {}): string {
	const config = providerConfigs[provider];
	const creds = getClientCredentials();

	if (!creds.clientId || !creds.redirectUri) {
		throw new Error(`OAuth credentials not configured for provider: ${provider}`);
	}

	const params = new URLSearchParams({
		client_id: creds.clientId,
		redirect_uri: creds.redirectUri,
		response_type: 'code',
		scope: config.scopes.join(' '),
		state: state
	});

	// Google lets the visitor pick the account, else it signs a refused account in again at once (#51); not
	// «consent» (#82: no lasting access)
	if (provider === 'google') params.set('prompt', 'select_account');
	if (again) {
		params.set('prompt', 'login');
		params.set('max_age', '0');
	}

	return `${config.authorizeUrl}?${params.toString()}`;
}

/**
 * Exchange authorization code for access token
 * @param code Authorization code from OAuth callback
 * @param provider OAuth provider
 * @returns Access token and related data
 */
export async function exchangeCodeForToken(
	code: string,
	provider: OAuthProvider
): Promise<OAuthTokenResponse> {
	const config = providerConfigs[provider];
	const creds = getClientCredentials();

	const params = new URLSearchParams({
		client_id: creds.clientId,
		client_secret: creds.clientSecret,
		code: code,
		redirect_uri: creds.redirectUri,
		grant_type: 'authorization_code'
	});

	const response = await fetch(config.tokenUrl, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded'
		},
		body: params.toString()
	});

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`Token exchange failed: ${response.status} - ${errorText}`);
	}

	return response.json();
}

const JWKS = { google: 'https://www.googleapis.com/oauth2/v3/certs' };
const ISSUER = { google: /^(https:\/\/)?accounts\.google\.com$/ };
const keySets = new Map<OAuthProvider, JWTVerifyGetKey>();
const providerKeys = (provider: OAuthProvider) => {
	if (!keySets.has(provider)) {
		keySets.set(provider, createRemoteJWKSet(new URL(JWKS[provider])));
	}
	return keySets.get(provider)!;
};

/**
 * #1500: when the person signed in at the provider, from the id_token's `auth_time`, checked against the provider's
 * keys, our client and the provider's issuer. undefined when there is no such token or claim: the sign-in then counts
 * as not recent, so a new Wiederherstellungscode asks for a new one
 */
export async function verifiedAuthTime(
	idToken: string | undefined,
	provider: OAuthProvider,
	key: CryptoKey | KeyObject | JWTVerifyGetKey | Uint8Array = providerKeys(provider)
): Promise<number | undefined> {
	if (!idToken) return undefined;
	try {
		const { payload } = await jwtVerify(idToken, key as never, { audience: getClientCredentials().clientId });
		const fromProvider = ISSUER[provider].test(String(payload.iss));
		return fromProvider && Number.isFinite(payload.auth_time) ? (payload.auth_time as number) : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Fetch user profile from OAuth provider
 * @param accessToken Access token from token exchange
 * @param provider OAuth provider
 * @returns User profile data normalized to JwtPayload format
 */
export async function fetchUserProfile(
	accessToken: string,
	provider: OAuthProvider
): Promise<JwtPayload & { emailVerified: boolean }> {
	const config = providerConfigs[provider];

	const response = await fetch(config.userInfoUrl, {
		headers: {
			Authorization: `Bearer ${accessToken}`
		}
	});

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`Failed to fetch user profile: ${response.status} - ${errorText}`);
	}

	const profile: GoogleUserProfile = await response.json();
	return {
		sub: profile.id,
		email: profile.email,
		name: profile.name,
		provider: 'google',
		emailVerified: profile.verified_email === true // ALLOWED_EMAILS counts only verified addresses (#51)
	};
}

/**
 * Check if a provider string is valid
 */
export function isValidProvider(provider: string): provider is OAuthProvider {
	return provider === 'google';
}

/** How the login page and the privacy page name a provider */
export const PROVIDER_NAMES: Record<OAuthProvider, string> = {
	google: 'Google'
};

/**
 * Get list of configured OAuth providers
 */
export function getConfiguredProviders(): OAuthProvider[] {
	const providers: OAuthProvider[] = [];

	if (validateProviderConfig('google')) {
		providers.push('google');
	}

	return providers;
}
