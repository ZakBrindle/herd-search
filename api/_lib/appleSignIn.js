import { sign } from 'node:crypto';

const APPLE = 'https://appleid.apple.com';
const IOS_CLIENT_ID = 'com.herdsearch.app';

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** The short-lived password Apple asks for, signed with the Sign in with Apple key. */
function clientSecret(clientId, env) {
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${b64({ alg: 'ES256', kid: env.APPLE_SIGN_IN_KEY_ID })}.${b64({
        iss: env.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: APPLE, sub: clientId,
    })}`;
    const key = env.APPLE_SIGN_IN_KEY.replace(/\\n/g, '\n');
    return `${unsigned}.${sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

/**
 * Disconnects Herd Search from someone's Apple account, which Apple requires when an account is deleted.
 * iPhones give a one-time code made for the app itself; the website and Android give a token made for the Services ID.
 * Returns false instead of failing, so a problem at Apple never stops someone deleting their account.
 */
export async function revokeApple(proof, { env = process.env, fetch = globalThis.fetch } = {}) {
    const { code, accessToken } = proof || {};
    if (typeof code !== 'string' && typeof accessToken !== 'string') return false;
    try {
        const clientId = code ? IOS_CLIENT_ID : env.APPLE_SERVICES_ID;
        if (!clientId || !env.APPLE_TEAM_ID || !env.APPLE_SIGN_IN_KEY_ID || !env.APPLE_SIGN_IN_KEY) {
            throw new Error('Sign in with Apple keys are not set up');
        }
        const client = { client_id: clientId, client_secret: clientSecret(clientId, env) };
        const post = async (path, fields) => {
            const res = await fetch(`${APPLE}${path}`, { method: 'POST', body: new URLSearchParams({ ...client, ...fields }) });
            if (!res.ok) throw new Error(`Apple answered ${res.status} for ${path}`);
            return res;
        };

        let token = accessToken, hint = 'access_token';
        if (code) {
            token = (await (await post('/auth/token', { code, grant_type: 'authorization_code' })).json()).refresh_token;
            hint = 'refresh_token';
            if (!token) throw new Error('Apple gave no token for this code');
        }
        await post('/auth/revoke', { token, token_type_hint: hint });
        return true;
    } catch (err) {
        console.error('Could not disconnect the Apple account:', err.message);
        return false;
    }
}
