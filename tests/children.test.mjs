// Run with: npm run test:backend (starts the Firestore and Auth emulators)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import childAccounts from '../api/child-accounts.js';
import { pruneChildAccounts } from '../api/_lib/children.js';
import { getDb, getFirebaseAdmin, grantPurchase } from '../api/_lib/firebaseAdmin.js';
import scheduleReminders from '../api/cron/schedule-reminders.js';
import sendNotification from '../api/send-notification.js';
import squadActions from '../api/squad-actions.js';
import createCheckout from '../api/create-checkout-session.js';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Refusing to run outside the emulator');
const db = getDb(), admin = getFirebaseAdmin(), DAY = 864e5;

// Sign-ins are kept in a list instead of the Auth service, and pushes in another instead of being sent
const logins = new Map(), pushes = [], auth = admin.auth();
Object.assign(auth, {
    verifyIdToken: async (token) => ({ uid: token, email: `${token}@example.test`, email_verified: true, ...(token.startsWith('child_') ? { child: true } : {}) }),
    createUser: async ({ uid }) => { logins.set(uid, {}); },
    setCustomUserClaims: async (uid, claims) => { logins.set(uid, claims); },
    createCustomToken: async (uid, claims) => JSON.stringify({ uid, claims }),
    revokeRefreshTokens: async (uid) => { logins.get(uid).revoked = true; },
    deleteUsers: async (uids) => { uids.forEach((u) => logins.delete(u)); },
    deleteUser: async (uid) => { logins.delete(uid); },
});
admin.messaging().sendEachForMulticast = async (m) => { pushes.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; };

const call = async (handler, token, body) => {
    const out = { status: 200 };
    const res = { setHeader() {}, status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; }, end() { return this; } };
    await handler({ method: 'POST', headers: { host: 'www.herd-search.com', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body }, res);
    return out;
};
const kids = (token, action, rest = {}) => call(childAccounts, token, { action, ...rest });
const get = async (path) => (await db.doc(path).get()).data();
const makeUser = (uid, extra) => db.doc(`users/${uid}`).set({ uid, displayName: `${uid} Example`, tier: 'free', friends: [], fcmTokens: [`t-${uid}`], ...extra });

beforeEach(async () => {
    for (const c of await db.listCollections()) await db.recursiveDelete(c);
    logins.clear(); pushes.length = 0;
    await makeUser('mum', { tier: 'standard', subscriptionExpiry: Date.now() + 20 * DAY, squadId: 's1', squadOwnerId: 'mum', currentArea: 'Toil Trees', location: { x: 0.3, y: 0.4 } });
    await makeUser('bob', { squadId: 's1', squadOwnerId: 'mum' });
    await makeUser('eve', { tier: 'standard', subscriptionExpiry: Date.now() + 20 * DAY, squadId: 's2', squadOwnerId: 'eve' });
    await db.doc('squads/s1').set({ ownerId: 'mum', members: ['mum', 'bob'] });
    await db.doc('squads/s2').set({ ownerId: 'eve', members: ['eve'] });
});

async function addChild(name = 'Daisy', parent = 'mum') {
    const { body: { inviteId, code } } = await kids(parent, 'createInvite');
    const entered = await kids('', 'enterCode', { code: `${code.slice(0, 4)}-${code.slice(4).toLowerCase()}` });
    assert.equal(entered.status, 200, JSON.stringify(entered.body));
    const done = await kids(parent, 'approve', { inviteId, name, color: 'blue', agreed: true });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    return { childUid: done.body.childUid, inviteId, code, secret: entered.body.secret };
}

test('a child joins only after the parent has named them and agreed', async () => {
    const { body: { inviteId, code } } = await kids('mum', 'createInvite');
    assert.equal((await kids('mum', 'approve', { inviteId, name: 'Daisy', color: 'blue', agreed: true })).status, 409, 'nobody has used the code yet');
    const { body: { secret, parentName } } = await kids('', 'enterCode', { code });
    assert.equal(parentName, 'mum');
    assert.deepEqual((await kids('', 'checkCode', { inviteId, secret })).body, { status: 'waiting' });
    assert.equal((await kids('mum', 'approve', { inviteId, name: 'Daisy', color: 'blue' })).status, 400, 'must agree');
    assert.equal((await kids('mum', 'approve', { inviteId, name: ' ', color: 'blue', agreed: true })).status, 400);
    assert.equal((await kids('mum', 'approve', { inviteId, name: 'Shithead', color: 'blue', agreed: true })).status, 400, 'offensive name');
    assert.equal((await kids('mum', 'approve', { inviteId, name: 'Daisy', color: 'plaid', agreed: true })).status, 400);
    assert.equal((await kids('eve', 'approve', { inviteId, name: 'Daisy', color: 'blue', agreed: true })).status, 409, 'someone else\'s code');
    assert.equal(logins.size, 0, 'failed attempts leave no sign-ins behind');

    const { body: { childUid } } = await kids('mum', 'approve', { inviteId, name: 'Daisy', color: 'blue', agreed: true });
    assert.deepEqual((await get('squads/s1')).members, ['mum', 'bob', childUid]);
    const child = await get(`users/${childUid}`);
    assert.deepEqual([child.isChild, child.parentUid, child.squadId, child.email, child.friends], [true, 'mum', 's1', undefined, []]);
    const { status, token } = (await kids('', 'checkCode', { inviteId, secret })).body;
    assert.equal(status, 'accepted');
    assert.deepEqual(JSON.parse(token), { uid: childUid, claims: { child: true } });
    assert.deepEqual((await kids('', 'checkCode', { inviteId, secret: 'guess' })).body, { status: 'ended' });
});

test('codes work once, run out, and are replaced by a new one', async () => {
    const first = (await kids('mum', 'createInvite')).body, second = (await kids('mum', 'createInvite')).body;
    assert.equal((await kids('', 'enterCode', { code: first.code })).status, 404);
    assert.equal((await kids('', 'enterCode', { code: second.code })).status, 200);
    assert.equal((await kids('', 'enterCode', { code: second.code })).status, 404);
    const third = (await kids('mum', 'createInvite')).body;
    await db.doc(`childInvites/${third.inviteId}`).update({ expiresAt: Date.now() - 1 });
    assert.equal((await kids('', 'enterCode', { code: third.code })).status, 404);
    for (const code of ['', 'ABC', null, { a: 1 }]) assert.equal((await kids('', 'enterCode', { code })).status, 404);
});

test('children take up spaces, and only a paying squad leader can add them', async () => {
    assert.equal((await kids('bob', 'createInvite')).status, 403);
    await addChild('Daisy'); await addChild('Max');
    assert.equal((await kids('mum', 'createInvite')).status, 409, 'squad of 4 is full');
    await db.doc('users/eve').update({ subscriptionExpiry: Date.now() - 1 });
    assert.equal((await kids('eve', 'createInvite')).status, 403);
});

test('a child cannot leave, invite, pay, message or act on the squad', async () => {
    const { childUid } = await addChild();
    for (const action of ['leaveOrDisbandSquad', 'acceptSquadInvite', 'kickMember', 'blockUser', 'findUserByEmail', 'deleteAccount']) {
        assert.equal((await call(squadActions, childUid, { action, targetUid: 'bob', inviteId: 'x' })).status, 403, action);
    }
    assert.equal((await call(createCheckout, childUid, { tierId: 'basic' })).status, 403);
    assert.equal((await call(sendNotification, childUid, { type: 'squad_vote', squadId: 's1', title: 'a', body: 'b' })).status, 403);
    for (const action of ['createInvite', 'remove', 'comeBack']) assert.equal((await kids(childUid, action, { childUid })).status, 403, action);
});

test('only the parent can remove the child, and everything about them goes', async () => {
    const { childUid } = await addChild();
    assert.equal((await kids('bob', 'remove', { childUid })).status, 403);
    assert.equal((await kids('mum', 'remove', { childUid: 'bob' })).status, 403, 'not a way to delete a grown-up');
    assert.equal((await call(squadActions, 'mum', { action: 'kickMember', targetUid: childUid })).status, 409);
    assert.equal((await call(squadActions, 'mum', { action: 'blockUser', targetUid: childUid })).status, 409);
    assert.equal((await kids('mum', 'remove', { childUid })).status, 200);
    assert.deepEqual((await get('squads/s1')).members, ['mum', 'bob']);
    assert.equal(await get(`users/${childUid}`), undefined);
    assert.equal(logins.size, 0);
});

test('a child is never left in a squad without their parent, or put in charge of one', async () => {
    const leave = {
        'joins another squad': async () => {
            await db.doc('squadInvites/i').set({ squadId: 's2', from: 'eve', to: 'mum', status: 'pending' });
            return call(squadActions, 'mum', { action: 'acceptSquadInvite', inviteId: 'i' });
        },
        'hands over and leaves': () => call(squadActions, 'mum', { action: 'leaveOrDisbandSquad', transferToUid: 'bob' }),
        'deletes their account': () => call(squadActions, 'mum', { action: 'deleteAccount' }),
    };
    for (const [how, act] of Object.entries(leave)) {
        await makeUser('mum', { tier: 'standard', subscriptionExpiry: Date.now() + 20 * DAY, squadId: 's1', squadOwnerId: 'mum' });
        await db.doc('squads/s1').set({ ownerId: 'mum', members: ['mum'] });
        const { childUid } = await addChild();
        await db.doc('squads/s1').update({ members: ['mum', childUid, 'bob'] }); // the child is next in line
        const r = await act();
        assert.equal(r.status, 200, `${how}: ${JSON.stringify(r.body)}`);
        const squad = await get('squads/s1');
        assert.deepEqual([squad.ownerId, squad.members], ['bob', ['bob']], how);
        assert.equal(await get(`users/${childUid}`), undefined, how);
        assert.equal(logins.has(childUid), false, how);
    }
});

test('emptying the squad sends grown-ups away but keeps the leader\'s own child', async () => {
    const { childUid } = await addChild();
    assert.equal((await call(squadActions, 'mum', { action: 'leaveOrDisbandSquad' })).status, 200);
    assert.deepEqual((await get('squads/s1')).members, ['mum', childUid]);
    assert.notEqual((await get('users/bob')).squadId, 's1');
});

test('come back: from the parent only, says where they are, and not twice in a row', async () => {
    const { childUid } = await addChild();
    await db.doc(`users/${childUid}`).update({ fcmTokens: ['t-child'] });
    assert.equal((await kids('bob', 'comeBack', { childUid })).status, 403);
    assert.deepEqual((await kids('mum', 'comeBack', { childUid })).body, { area: 'Toil Trees', childName: 'Daisy', notified: true });
    assert.match(pushes[0].notification.body, /mum is at Toil Trees/);
    assert.deepEqual((await get(`users/${childUid}`)).comeBack.location, { x: 0.3, y: 0.4 });
    assert.equal((await kids('mum', 'comeBack', { childUid })).status, 429);
    pushes.length = 0;
    await call(sendNotification, 'bob', { type: 'come_back', squadId: 's1', title: 'Come to me', body: 'now' });
    assert.ok(!pushes.some((p) => p.tokens.includes('t-child')), 'another member cannot send one');
});

test('a child gets vote alerts but never chat ones', async () => {
    const { childUid } = await addChild();
    await db.doc(`users/${childUid}`).update({ fcmTokens: ['t-child'] });
    for (const [type, expected] of [['squad_chat', false], ['friend_checkin', false], ['general', false], ['squad_vote', true]]) {
        pushes.length = 0;
        await call(sendNotification, 'bob', { type, squadId: 's1', title: 'a', body: 'b' });
        assert.equal(pushes.some((p) => p.tokens.includes('t-child')), expected, type);
    }
});

test('a new phone takes over from the old one without using another space', async () => {
    const { childUid } = await addChild();
    assert.equal((await kids('eve', 'createInvite', { childUid })).status, 404);
    const { body: { inviteId, code } } = await kids('mum', 'createInvite', { childUid });
    const { body: { secret } } = await kids('', 'enterCode', { code });
    assert.deepEqual((await kids('mum', 'approve', { inviteId })).body, { childUid });
    assert.equal(JSON.parse((await kids('', 'checkCode', { inviteId, secret })).body.token).uid, childUid);
    assert.equal(logins.get(childUid).revoked, true);
    assert.equal((await get('squads/s1')).members.length, 3);
});

test('children\'s details are not kept 30 days after the plan ends', async () => {
    const { childUid } = await addChild();
    assert.equal(await pruneChildAccounts(admin, db), 0);
    await db.doc('users/mum').update({ subscriptionExpiry: Date.now() - 10 * DAY });
    await db.doc(`users/${childUid}`).update({ createdAt: Date.now() - 60 * DAY });
    assert.equal(await pruneChildAccounts(admin, db), 0);
    await db.doc('users/mum').update({ subscriptionExpiry: Date.now() - 31 * DAY });
    assert.equal(await pruneChildAccounts(admin, db), 1);
    assert.equal(await get(`users/${childUid}`), undefined);
    assert.equal((await db.collection('childInvites').get()).size, 1, 'the used code goes when it expires');
    await pruneChildAccounts(admin, db, Date.now() + DAY);
    assert.equal((await db.collection('childInvites').get()).size, 0);
});

const crowd = async (expiry) => {
    const { childUid } = await addChild();
    await db.doc('squadInvites/i1').set({ from: 'mum', to: 'eve', squadId: 's1', status: 'pending' });
    await db.doc('squads/s1').update({ activeVote: { votes: {} } });
    await db.doc('users/mum').update({ subscriptionExpiry: expiry });
    pushes.length = 0;
    return childUid;
};
const isEmptied = async (childUid) => {
    assert.deepEqual((await get('squads/s1')).members, ['mum']);
    assert.equal((await get('squads/s1')).activeVote, undefined);
    const bob = await get('users/bob');
    assert.notEqual(bob.squadId, 's1');
    assert.deepEqual((await get(`squads/${bob.squadId}`)).members, ['bob']);
    assert.equal(bob.squadOwnerId, 'bob');
    assert.equal(await get(`users/${childUid}`), undefined);
    assert.equal(logins.has(childUid), false);
    assert.equal(await get('squadInvites/i1'), undefined);
};

test('the timed job empties the squad when the leader\'s plan ends, once, and tells them', async () => {
    process.env.CRON_SECRET = 'cron-test';
    const run = () => call(scheduleReminders, 'cron-test');
    const childUid = await crowd(Date.now() + DAY);
    await run();
    assert.equal((await get('squads/s1')).members.length, 3, 'nothing happens while the plan is running');
    await db.doc('users/mum').update({ subscriptionExpiry: Date.now() - 1000 });
    await run();
    await isEmptied(childUid);
    assert.equal((await get('users/mum')).tier, 'free');
    assert.equal((await get('users/eve')).tier, 'standard', 'other people\'s plans are left alone');
    assert.deepEqual(pushes.map((p) => [p.tokens, p.notification?.title ?? p.data?.title]), [[['t-mum'], 'Your plan has ended']]);
    await run();
    assert.equal(pushes.length, 1);
});

test('anyone in the squad can ask for a finished plan to be ended, but not a running one', async () => {
    const childUid = await crowd(Date.now() + DAY);
    assert.deepEqual((await call(squadActions, 'bob', { action: 'endFinishedPlan' })).body, { ended: false, removed: 0 });
    await db.doc('users/mum').update({ subscriptionExpiry: Date.now() - 1000 });
    assert.deepEqual((await call(squadActions, 'eve', { action: 'endFinishedPlan' })).body, { ended: false, removed: 0 }, 'eve is in another squad');
    assert.deepEqual((await call(squadActions, 'bob', { action: 'endFinishedPlan' })).body, { ended: true, removed: 2 });
    await isEmptied(childUid);
});

test('a smaller plan bought after the old one ended starts with an empty squad', async () => {
    const childUid = await crowd(Date.now() - 1000);
    await grantPurchase({ db, userId: 'mum', tierId: 'basic', ledgerRef: db.doc('stripe_sessions/x1'), ledgerData: {}, purchaseFields: {} });
    await isEmptied(childUid);
    const mum = await get('users/mum');
    assert.equal(mum.tier, 'basic');
    assert.ok(Math.abs(mum.subscriptionExpiry - Date.now() - 30 * DAY) < 10000);
});

test('renewing before the plan ends keeps the squad', async () => {
    await crowd(Date.now() + DAY);
    await grantPurchase({ db, userId: 'mum', tierId: 'standard', ledgerRef: db.doc('stripe_sessions/x2'), ledgerData: {}, purchaseFields: {} });
    assert.equal((await get('squads/s1')).members.length, 3);
});

test('someone whose own plan ended stays in another leader\'s squad', async () => {
    await db.doc('users/bob').update({ tier: 'basic', subscriptionExpiry: Date.now() - 1000 });
    await call(scheduleReminders, 'cron-test');
    assert.equal((await get('users/bob')).tier, 'free');
    assert.equal((await get('users/bob')).squadId, 's1');
    assert.deepEqual((await get('squads/s1')).members, ['mum', 'bob']);
});
