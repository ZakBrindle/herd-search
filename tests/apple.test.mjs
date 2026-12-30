// Run with: npm run test:backend (starts the Firestore emulator)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { THIRTY_DAYS_MS as MONTH, getDb, getFirebaseAdmin } from '../api/_lib/firebaseAdmin.js';
import { APPLE_PRODUCTS, accountUuid, readTransaction } from '../api/_lib/appStore.js';
import { PLAY_PRODUCTS } from '../api/_lib/googlePlay.js';
import { revokeApple } from '../api/_lib/appleSignIn.js';
import verifyApple, { redeemApplePurchase } from '../api/verify-apple-purchase.js';
import squadActions from '../api/squad-actions.js';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Refusing to run outside the emulator');
const db = getDb();
const signed = JSON.parse(readFileSync(new URL('./apple-purchases.fixture.json', import.meta.url)));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 20000, `${actual} is not close to ${expected}`);

// Stand in for Firebase sign-in: the bearer token is "uid:provider:seconds since signing in"
const auth = getFirebaseAdmin().auth();
const deleted = [];
auth.verifyIdToken = async (token) => {
    const [uid, provider = 'google.com', age = '0'] = token.split(':');
    return { uid, email: `${uid}@example.test`, email_verified: true, auth_time: Date.now() / 1000 - Number(age), firebase: { sign_in_provider: provider } };
};
auth.createCustomToken = async (uid) => `token-for-${uid}`;
auth.deleteUser = async (uid) => { deleted.push(uid); };

async function call(handler, token, body) {
    const out = { status: 200, body: null };
    const res = { setHeader() {}, status(code) { out.status = code; return this; }, json(b) { out.body = b; return this; }, end() { return this; } };
    await handler({ method: 'POST', headers: { authorization: `Bearer ${token}`, host: 'www.herd-search.com' }, body }, res);
    return out;
}
const user = async (uid) => (await db.doc(`users/${uid}`).get()).data();
const makeUser = (uid, extra = {}) => db.doc(`users/${uid}`).set({ uid, email: `${uid}@example.test`, displayName: uid, tier: 'free', friends: [], ...extra });
const purchase = (uid, extra = {}) => ({
    transactionId: 't1', productId: 'pass_standard_30d', appAccountToken: accountUuid(uid).toLowerCase(), environment: 'Production', ...extra,
});

beforeEach(async () => {
    deleted.length = 0;
    for (const c of await db.listCollections()) await db.recursiveDelete(c);
});

test('App Store: only purchases Apple signed for this app are read', async () => {
    assert.equal((await readTransaction(signed.good, signed.root)).productId, 'pass_basic_30d');
    assert.equal((await readTransaction(signed.sandbox, signed.root)).environment, 'Sandbox');

    await assert.rejects(readTransaction(signed.good), /Not signed by Apple/, 'someone else\'s certificate');
    await assert.rejects(readTransaction(signed.wrongKey, signed.root), 'right certificates, wrong key');
    await assert.rejects(readTransaction(signed.otherApp, signed.root), 'bought in another app');
    // Apple's library does not check signatures for these two, so they must never get that far
    await assert.rejects(readTransaction(signed.xcode, signed.root), /Unknown environment/);
    await assert.rejects(readTransaction(signed.localTesting, signed.root), /Unknown environment/);

    const [head, , signature] = signed.good.split('.');
    const changed = { ...JSON.parse(Buffer.from(signed.good.split('.')[1], 'base64url')), productId: 'pass_festival_30d' };
    await assert.rejects(readTransaction(`${head}.${Buffer.from(JSON.stringify(changed)).toString('base64url')}.${signature}`, signed.root), 'edited after signing');
});

test('App Store: the endpoint refuses forged and broken purchases', async () => {
    await makeUser('ann');
    for (const signedTransaction of [signed.good, signed.xcode, 'rubbish', 'a.b.c', '', null, 7]) {
        assert.equal((await call(verifyApple, 'ann', { signedTransaction })).status, 400);
    }
    assert.equal((await user('ann')).tier, 'free');
});

test('App Store: a pass is granted once, and can be bought again', async () => {
    await makeUser('ann');
    const args = { db, uid: 'ann', purchase: purchase('ann') };
    const [a, b] = await Promise.all([redeemApplePurchase(args), redeemApplePurchase(args)]);
    assert.deepEqual([a.verified, b.verified, a.alreadyProcessed !== b.alreadyProcessed], [true, true, true]);
    assert.equal((await user('ann')).tier, 'standard');
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);

    await redeemApplePurchase({ ...args, purchase: purchase('ann', { transactionId: 't2' }) });
    near((await user('ann')).subscriptionExpiry, Date.now() + 2 * MONTH);
    const receipt = (await db.doc('purchases/apple_t2').get()).data();
    assert.deepEqual([receipt.source, receipt.status, receipt.sandboxMode], ['app_store', 'completed', false]);
});

test('App Store: refunded, stolen, unstamped and unknown purchases grant nothing', async () => {
    await makeUser('ann');
    await makeUser('mallory');
    const redeem = (uid, p) => redeemApplePurchase({ db, uid, purchase: p });
    assert.equal((await redeem('ann', purchase('ann', { revocationDate: 1 }))).status, 'refunded');
    assert.equal((await redeem('mallory', purchase('ann'))).httpStatus, 403);
    assert.equal((await redeem('ann', purchase('ann', { appAccountToken: undefined }))).httpStatus, 403);
    assert.equal((await redeem('ann', purchase('ann', { productId: 'toString' }))).httpStatus, 400);
    assert.deepEqual([(await user('ann')).tier, (await user('mallory')).tier], ['free', 'free']);
});

test('App Store: Personalise Package unlocks for good, and both shops sell the same things', async () => {
    await makeUser('ann');
    await redeemApplePurchase({ db, uid: 'ann', purchase: purchase('ann', { productId: 'personalise_package' }) });
    assert.equal((await user('ann')).unlockedPersonalisePackage, true);
    assert.deepEqual(APPLE_PRODUCTS, Object.fromEntries(Object.entries(PLAY_PRODUCTS).map(([id, p]) => [id, p.tierId])));
});

test('Apple sign-in on Android: only a fresh Apple sign-in is passed on to the app', async () => {
    const start = (token) => call(squadActions, token, { action: 'startAppSession' });
    assert.deepEqual((await start('ann:apple.com')).body, { token: 'token-for-ann' });
    assert.equal((await start('ann:google.com')).status, 403);
    assert.equal((await start('ann:custom')).status, 403);
    assert.equal((await start('ann:apple.com:600')).status, 403);
});

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const env = {
    APPLE_TEAM_ID: 'TEAM', APPLE_SIGN_IN_KEY_ID: 'KEY', APPLE_SERVICES_ID: 'com.herdsearch.web',
    // Vercel often stores line breaks as \n
    APPLE_SIGN_IN_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\\n'),
};
function fakeApple(ok = true) {
    const calls = [];
    const fetch = async (url, { body }) => {
        calls.push({ path: new URL(url).pathname, ...Object.fromEntries(body) });
        return { ok, status: ok ? 200 : 400, json: async () => ({ refresh_token: 'refresh' }) };
    };
    return { calls, fetch, env };
}

test('Deleting an account disconnects Apple, from an iPhone and from the web', async () => {
    const iphone = fakeApple();
    assert.equal(await revokeApple({ code: 'c' }, iphone), true);
    assert.deepEqual(iphone.calls.map((c) => [c.path, c.client_id, c.code || c.token, c.token_type_hint]), [
        ['/auth/token', 'com.herdsearch.app', 'c', undefined],
        ['/auth/revoke', 'com.herdsearch.app', 'refresh', 'refresh_token'],
    ]);
    const [head, claims, signature] = iphone.calls[0].client_secret.split('.');
    assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
    assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).sub, 'com.herdsearch.app');

    const web = fakeApple();
    assert.equal(await revokeApple({ accessToken: 'a' }, web), true);
    assert.deepEqual(web.calls.map((c) => [c.path, c.client_id, c.token, c.token_type_hint]), [['/auth/revoke', 'com.herdsearch.web', 'a', 'access_token']]);
});

test('A problem at Apple never stops an account being deleted', async () => {
    assert.equal(await revokeApple({ code: 'c' }, fakeApple(false)), false);
    assert.equal(await revokeApple({ code: 'c' }, { ...fakeApple(), env: {} }), false);
    for (const nothing of [undefined, null, {}, { code: 5 }]) assert.equal(await revokeApple(nothing, fakeApple()), false);

    await makeUser('ann');
    const r = await call(squadActions, 'ann', { action: 'deleteAccount', apple: null });
    assert.deepEqual([r.status, r.body, deleted, await user('ann')], [200, { deleted: true, appleDisconnected: false }, ['ann'], undefined]);
});
