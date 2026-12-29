import test, { after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, addDoc } from 'firebase/firestore';

const env = await initializeTestEnvironment({
    projectId: 'demo-herd-rules',
    firestore: { rules: readFileSync('firestore.updated.rules', 'utf8'), host: '127.0.0.1', port: 8787 },
});
const as = (uid, claims = {}) => env.authenticatedContext(uid, { email: `${uid}@example.test`, email_verified: true, ...claims }).firestore();
const freshUser = (uid) => ({
    uid, displayName: uid, email: `${uid}@example.test`, photoURL: '', tier: 'free', isDev: false, unlockedPersonalisePackage: false,
    isPaymentPending: false, createdAt: 1, friends: [], location: null, currentArea: 'unknown', useGps: true,
});

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'users/ann'), { ...freshUser('ann'), friends: ['bob'], squadId: 'sa', squadOwnerId: 'ann', location: { x: 1, y: 1 } });
        await setDoc(doc(db, 'users/bob'), { ...freshUser('bob'), friends: ['ann'], squadId: 'sb', squadOwnerId: 'bob' });
        await setDoc(doc(db, 'users/mallory'), { ...freshUser('mallory'), squadId: 'sm', squadOwnerId: 'mallory' });
        await setDoc(doc(db, 'squads/sa'), { ownerId: 'ann', members: ['ann'] });
        await setDoc(doc(db, 'squads/sm'), { ownerId: 'mallory', members: ['mallory'] });
        await setDoc(doc(db, 'public/user_profiles/users/ann'), { uid: 'ann', email: 'ann@example.test' });
        await setDoc(doc(db, 'purchases/p1'), { userId: 'ann', userEmail: 'ann@example.test', status: 'completed' });
        for (const c of ['friendRequests', 'squadInvites', 'squadJoinRequests']) {
            await setDoc(doc(db, `${c}/r1`), { from: 'mallory', to: 'bob', status: 'pending', squadId: 'sm' });
        }
    });
});
after(() => env.cleanup());

test('sign-up works, but not with friends, a squad or a paid tier already set', async () => {
    const db = as('new');
    await assertFails(setDoc(doc(db, 'users/new'), { ...freshUser('new'), friends: ['ann'] }));
    await assertFails(setDoc(doc(db, 'users/new'), { ...freshUser('new'), squadId: 'sa' }));
    await assertFails(setDoc(doc(db, 'users/new'), { ...freshUser('new'), tier: 'festival' }));
    await assertSucceeds(setDoc(doc(db, 'users/new'), freshUser('new')));
    const squad = await assertSucceeds(addDoc(collection(db, 'squads'), { ownerId: 'new', members: ['new'], pendingMembers: [], createdAt: 1 }));
    await assertSucceeds(updateDoc(doc(db, 'users/new'), { squadId: squad.id, squadOwnerId: 'new' }));
});

test('locations are visible to friends only', async () => {
    await assertSucceeds(getDoc(doc(as('bob'), 'users/ann')));
    await assertFails(getDoc(doc(as('mallory'), 'users/ann')));
});

test('nobody can give themselves a pass, friends or someone else\'s squad', async () => {
    const me = doc(as('mallory'), 'users/mallory');
    for (const change of [{ tier: 'festival' }, { subscriptionExpiry: 9e12 }, { unlockedPersonalisePackage: true }, { isDev: true }, { friends: ['ann'] }, { squadId: 'sa', squadOwnerId: 'mallory' }]) {
        await assertFails(updateDoc(me, change));
    }
    await assertSucceeds(updateDoc(me, { location: { x: 0.5, y: 0.5 }, currentArea: 'Toil Trees', lastUpdate: 2 }));
    await assertSucceeds(updateDoc(me, { location: { x: 0.5, y: 0.5, festivalId: 'kendal-calling' }, currentArea: 'Parklands', lastUpdate: 3 }));
    await assertSucceeds(updateDoc(me, { festivalPreference: 'kendal-calling' }));
    await assertFails(updateDoc(doc(as('bob'), 'users/mallory'), { festivalPreference: 'beat-herder' }));
});

test('a sender cannot rewrite their request to look like it came from the victim', async () => {
    for (const c of ['friendRequests', 'squadInvites', 'squadJoinRequests']) {
        await assertFails(updateDoc(doc(as('mallory'), `${c}/r1`), { from: 'ann', to: 'mallory' }));
        await assertFails(updateDoc(doc(as('bob'), `${c}/r1`), { from: 'ann' }));
        await assertSucceeds(updateDoc(doc(as('bob'), `${c}/r1`), { status: 'declined', updatedAt: 2 }));
        await assertSucceeds(deleteDoc(doc(as('mallory'), `${c}/r1`)));
    }
});

test('only the squad leader can invite to that squad', async () => {
    await assertFails(addDoc(collection(as('mallory'), 'squadInvites'), { squadId: 'sa', from: 'mallory', to: 'bob', status: 'pending' }));
    await assertFails(addDoc(collection(as('mallory'), 'squadInvites'), { squadId: 'sm', from: 'mallory', to: 'mallory', status: 'pending' }));
    await assertSucceeds(addDoc(collection(as('ann'), 'squadInvites'), { squadId: 'sa', from: 'ann', to: 'bob', status: 'pending' }));
});

test('email addresses cannot be harvested', async () => {
    await assertFails(getDocs(collection(as('mallory'), 'public/user_profiles/users')));
    await assertFails(getDocs(query(collection(as('mallory'), 'public/user_profiles/users'), where('email', '==', 'ann@example.test'))));
    await assertSucceeds(getDoc(doc(as('mallory'), 'public/user_profiles/users/ann')));
});

test('purchases: own only, no unverified email claims, no forged receipts', async () => {
    await assertSucceeds(getDoc(doc(as('ann'), 'purchases/p1')));
    await assertFails(getDoc(doc(as('mallory', { email: 'ann@example.test', email_verified: false }), 'purchases/p1')));
    await assertFails(addDoc(collection(as('mallory'), 'purchases'), { userId: 'mallory', tier: 'festival', status: 'completed' }));
    await assertFails(getDoc(doc(as('ann'), 'play_purchases/x')));
    await assertFails(getDoc(doc(as('ann'), 'stripe_sessions/x')));
});

test('a block stops new requests both ways, and only the blocker can see it', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'blocks/bob_mallory'), { blocker: 'bob', blocked: 'mallory', blockedName: 'mallory' }));
    const request = (from, to, extra = {}) => ({ from, to, status: 'pending', createdAt: 1, ...extra });
    for (const c of ['friendRequests', 'squadJoinRequests']) {
        await assertFails(addDoc(collection(as('mallory'), c), request('mallory', 'bob')));
        await assertFails(addDoc(collection(as('bob'), c), request('bob', 'mallory')));
        await assertSucceeds(addDoc(collection(as('mallory'), c), request('mallory', 'ann')));
    }
    await assertFails(addDoc(collection(as('mallory'), 'squadInvites'), request('mallory', 'bob', { squadId: 'sm' })));
    await assertSucceeds(addDoc(collection(as('mallory'), 'squadInvites'), request('mallory', 'ann', { squadId: 'sm' })));

    const mine = (uid) => query(collection(as(uid), 'blocks'), where('blocker', '==', uid));
    await assertSucceeds(getDocs(mine('bob')));
    await assertFails(getDoc(doc(as('mallory'), 'blocks/bob_mallory')));
    await assertFails(getDocs(query(collection(as('mallory'), 'blocks'), where('blocked', '==', 'mallory'))));
    await assertFails(deleteDoc(doc(as('mallory'), 'blocks/bob_mallory')));
    await assertFails(setDoc(doc(as('mallory'), 'blocks/mallory_ann'), { blocker: 'mallory', blocked: 'ann' }));
});

test('reports are for admins only', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'reports/r1'), { reporterUid: 'ann', reportedUid: 'bob', status: 'open' }));
    for (const uid of ['ann', 'bob']) {
        await assertFails(getDoc(doc(as(uid), 'reports/r1')));
        await assertFails(updateDoc(doc(as(uid), 'reports/r1'), { status: 'closed' }));
    }
    await assertFails(addDoc(collection(as('ann'), 'reports'), { reporterUid: 'ann' }));
    await assertSucceeds(getDoc(doc(as('bUNLX0K2L7b4pROkz4LR2JUXsjn2'), 'reports/r1')));
});
