// Run with: npm run test:backend (starts the Firestore emulator)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { THIRTY_DAYS_MS as MONTH, applyPaidCheckoutSession, getDb, getFirebaseAdmin } from '../api/_lib/firebaseAdmin.js';
import { sha256 } from '../api/_lib/googlePlay.js';
import { redeemPlayPurchase } from '../api/verify-play-purchase.js';
import restorePurchases from '../api/restore-purchases.js';
import squadActions from '../api/squad-actions.js';
import createCheckout from '../api/create-checkout-session.js';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Refusing to run outside the emulator');
const db = getDb();
const YEAR = 365 * 24 * 60 * 60 * 1000;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 20000, `${actual} is not close to ${expected}`);

// Stand in for token checks: the bearer token is the uid, or "uid:unverified"
getFirebaseAdmin().auth().verifyIdToken = async (token) => {
    const [uid, flag] = token.split(':');
    return { uid, email: `${uid}@example.test`, email_verified: flag !== 'unverified' };
};

async function call(handler, token, body, { method = 'POST', origin } = {}) {
    const out = { status: 200, headers: {}, body: null };
    const res = {
        setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
        status(code) { out.status = code; return this; },
        json(b) { out.body = b; return this; },
        end() { return this; },
    };
    await handler({ method, headers: { authorization: `Bearer ${token}`, host: 'www.herd-search.com', origin }, body }, res);
    return out;
}
const user = async (uid) => (await db.doc(`users/${uid}`).get()).data();
const makeUser = (uid, extra = {}) =>
    db.doc(`users/${uid}`).set({ uid, email: `${uid}@example.test`, displayName: uid, tier: 'free', friends: [], ...extra });

let n = 0;
async function payStripe(uid, tierId) {
    const id = `cs_${++n}`;
    const purchase = await db.collection('purchases').add({ userId: uid, userEmail: `${uid}@example.test`, tier: tierId, status: 'started', createdAt: Date.now() });
    const session = { id, payment_status: 'paid', metadata: { userId: uid, tierId, purchaseId: purchase.id } };
    return { session, purchase, result: await applyPaidCheckoutSession({ db, session }) };
}
function fakePlay(uid, state = {}) {
    const purchase = { purchaseState: 0, consumptionState: 0, acknowledgementState: 0, orderId: 'GPA.1', obfuscatedExternalAccountId: sha256(uid), ...state };
    const calls = [];
    return {
        calls, purchase,
        getPurchase: async () => ({ ...purchase }),
        consume: async () => { calls.push('consume'); if (state.failConsume) throw new Error('network'); purchase.consumptionState = 1; },
        acknowledge: async () => { calls.push('acknowledge'); purchase.acknowledgementState = 1; },
    };
}

beforeEach(async () => {
    for (const c of await db.listCollections()) await db.recursiveDelete(c);
});

test('Stripe: a new customer gets 30 days and a completed receipt', async () => {
    await makeUser('ann');
    const { purchase, result } = await payStripe('ann', 'standard');
    assert.equal(result.verified, true);
    assert.equal((await user('ann')).tier, 'standard');
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);
    assert.equal((await purchase.get()).data().status, 'completed');
});

test('Stripe: a customer whose pass ended last year can buy again and gets 30 fresh days', async () => {
    for (const tier of ['basic', 'standard', 'premium', 'festival']) {
        const uid = `back_${tier}`;
        await makeUser(uid, { tier: 'standard', subscriptionExpiry: Date.now() - YEAR + MONTH });
        await payStripe(uid, tier);
        assert.equal((await user(uid)).tier, tier);
        near((await user(uid)).subscriptionExpiry, Date.now() + MONTH);
    }
});

test('Stripe: the webhook and the return page together only grant once', async () => {
    await makeUser('ann');
    const { session } = await payStripe('ann', 'basic');
    await Promise.all([1, 2, 3].map(() => applyPaidCheckoutSession({ db, session })));
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);
});

test('Stripe: renewing early adds 30 days to the time left', async () => {
    await makeUser('ann', { tier: 'basic', subscriptionExpiry: Date.now() + MONTH / 2 });
    await payStripe('ann', 'basic');
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH * 1.5);
});

test('Stripe: the Personalise Package is permanent and leaves the pass alone', async () => {
    const expiry = Date.now() + 1000000;
    await makeUser('ann', { tier: 'basic', subscriptionExpiry: expiry });
    await payStripe('ann', 'personalise_package');
    const u = await user('ann');
    assert.deepEqual([u.unlockedPersonalisePackage, u.tier, u.subscriptionExpiry], [true, 'basic', expiry]);
});

test('Stripe: an unpaid session grants nothing', async () => {
    await makeUser('ann');
    const r = await applyPaidCheckoutSession({ db, session: { id: 'x', payment_status: 'unpaid', metadata: { userId: 'ann', tierId: 'basic' } } });
    assert.equal(r.verified, false);
    assert.equal((await user('ann')).tier, 'free');
});

test('Restore: keeps every day paid for by back-to-back renewals', async () => {
    const start = Date.now() - MONTH / 2;
    await makeUser('ann');
    for (const t of [start, start + 1000]) {
        await db.collection('purchases').add({ userId: 'ann', tier: 'basic', status: 'completed', completedAt: t });
    }
    const r = await call(restorePurchases, 'ann', {});
    assert.equal(r.body.restoredTier, 'basic');
    near((await user('ann')).subscriptionExpiry, start + 2 * MONTH);
});

test('Restore: last year\'s pass does not come back, and longer access is never cut short', async () => {
    await makeUser('old');
    await db.collection('purchases').add({ userId: 'old', tier: 'festival', status: 'completed', completedAt: Date.now() - YEAR });
    assert.equal((await call(restorePurchases, 'old', {})).body.restored, false);
    assert.equal((await user('old')).tier, 'free');

    const long = Date.now() + 5 * MONTH;
    await makeUser('ann', { tier: 'premium', subscriptionExpiry: long });
    await db.collection('purchases').add({ userId: 'ann', tier: 'basic', status: 'completed', completedAt: Date.now() });
    await call(restorePurchases, 'ann', {});
    assert.deepEqual([(await user('ann')).tier, (await user('ann')).subscriptionExpiry], ['premium', long]);
});

test('Restore: an unverified email cannot claim someone else\'s purchases', async () => {
    await makeUser('mallory');
    await db.collection('purchases').add({ userId: 'gone', userEmail: 'mallory@example.test', tier: 'festival', status: 'completed', completedAt: Date.now() });
    assert.equal((await call(restorePurchases, 'mallory:unverified', {})).body.restored, false);
    assert.equal((await call(restorePurchases, 'mallory', {})).body.restored, true);
});

test('Google Play: pass is granted, consumed so it can be rebought, and works again a year later', async () => {
    await makeUser('ann');
    const first = fakePlay('ann');
    const r = await redeemPlayPurchase({ db, play: first, uid: 'ann', productId: 'pass_standard_30d', purchaseToken: 'token-2026' });
    assert.deepEqual([r.verified, r.finished, first.calls], [true, true, ['consume']]);
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);

    await db.doc('users/ann').update({ subscriptionExpiry: Date.now() - YEAR });
    await redeemPlayPurchase({ db, play: fakePlay('ann'), uid: 'ann', productId: 'pass_standard_30d', purchaseToken: 'token-2027' });
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);
    assert.equal((await db.collection('purchases').get()).size, 2);
});

test('Google Play: replays do not add time, and an interrupted purchase is finished on retry', async () => {
    await makeUser('ann');
    const args = { db, uid: 'ann', productId: 'pass_basic_30d', purchaseToken: 't1' };
    assert.equal((await redeemPlayPurchase({ ...args, play: fakePlay('ann', { failConsume: true }) })).finished, false);
    const retry = fakePlay('ann');
    const r = await redeemPlayPurchase({ ...args, play: retry });
    assert.deepEqual([r.alreadyProcessed, r.finished, retry.calls], [true, true, ['consume']]);
    near((await user('ann')).subscriptionExpiry, Date.now() + MONTH);
});

test('Google Play: pending, cancelled, used and stolen purchases grant nothing', async () => {
    await makeUser('ann');
    await makeUser('mallory');
    const redeem = (uid, play) => redeemPlayPurchase({ db, play, uid, productId: 'pass_festival_30d', purchaseToken: 'tok' });
    assert.equal((await redeem('ann', fakePlay('ann', { purchaseState: 2 }))).status, 'pending');
    assert.equal((await redeem('ann', fakePlay('ann', { purchaseState: 1 }))).status, 'cancelled');
    assert.equal((await redeem('ann', fakePlay('ann', { consumptionState: 1 }))).httpStatus, 409);
    assert.equal((await redeem('mallory', fakePlay('ann'))).httpStatus, 403);
    assert.equal((await user('ann')).tier, 'free');
    assert.equal((await user('mallory')).tier, 'free');
});

test('Google Play: Personalise Package is acknowledged, never consumed', async () => {
    await makeUser('ann');
    const play = fakePlay('ann');
    await redeemPlayPurchase({ db, play, uid: 'ann', productId: 'personalise_package', purchaseToken: 'p' });
    assert.deepEqual(play.calls, ['acknowledge']);
    assert.equal((await user('ann')).unlockedPersonalisePackage, true);
});

async function squadWithInvite({ from = 'owner', status = 'pending' } = {}) {
    await makeUser('owner', { tier: 'basic', subscriptionExpiry: Date.now() + MONTH, squadId: 's1', squadOwnerId: 'owner' });
    await makeUser('bob', { squadId: 's2', squadOwnerId: 'bob' });
    await db.doc('squads/s1').set({ ownerId: 'owner', members: ['owner'] });
    await db.doc('squads/s2').set({ ownerId: 'bob', members: ['bob'] });
    await db.doc('squadInvites/i1').set({ squadId: 's1', from, to: 'bob', status });
    await db.doc('friendRequests/f1').set({ from: 'owner', to: 'bob', status: 'pending' });
}

test('Squads: accepting a joint friend request and squad invite works', async () => {
    await squadWithInvite();
    const r = await call(squadActions, 'bob', { action: 'acceptSquadInvite', inviteId: 'i1', friendRequestId: 'f1' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual((await db.doc('squads/s1').get()).data().members, ['owner', 'bob']);
    assert.deepEqual((await user('bob')).friends, ['owner']);
});

test('Squads: a self-made invite cannot get you into a stranger\'s squad', async () => {
    await squadWithInvite({ from: 'bob' });
    assert.equal((await call(squadActions, 'bob', { action: 'acceptSquadInvite', inviteId: 'i1' })).status, 403);
    assert.deepEqual((await db.doc('squads/s1').get()).data().members, ['owner']);
});

test('Squads: an expired pass blocks new members until the leader pays again', async () => {
    await squadWithInvite();
    await db.doc('users/owner').update({ subscriptionExpiry: Date.now() - 1000 });
    assert.equal((await call(squadActions, 'bob', { action: 'acceptSquadInvite', inviteId: 'i1' })).status, 409);
    await payStripe('owner', 'basic');
    assert.equal((await call(squadActions, 'bob', { action: 'acceptSquadInvite', inviteId: 'i1' })).status, 200);
});

test('Squads: leader can remove members, but not people outside the squad', async () => {
    await squadWithInvite();
    assert.equal((await call(squadActions, 'owner', { action: 'kickMember', targetUid: 'bob' })).status, 409);
    await call(squadActions, 'bob', { action: 'acceptSquadInvite', inviteId: 'i1' });
    assert.equal((await call(squadActions, 'owner', { action: 'kickMember', targetUid: 'bob' })).status, 200);
    assert.deepEqual((await db.doc('squads/s1').get()).data().members, ['owner']);
});

test('API: the Android app can call it, other sites cannot, and admin-only plans stay locked', async () => {
    const pre = await call(createCheckout, '', {}, { method: 'OPTIONS', origin: 'https://localhost' });
    assert.deepEqual([pre.status, pre.headers['access-control-allow-origin']], [204, 'https://localhost']);
    const other = await call(createCheckout, '', {}, { method: 'OPTIONS', origin: 'https://evil.test' });
    assert.equal(other.headers['access-control-allow-origin'], undefined);
    assert.equal((await call(createCheckout, 'ann', { tierId: 'dev_tier_test' })).status, 403);
});
