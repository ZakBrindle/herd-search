import { randomBytes, randomInt, createHash, randomUUID } from 'node:crypto';
import { TIER_LIMITS, isActiveSub } from './firebaseAdmin.js';
import { httpError } from './safety.js';
import { isOffensive } from './cleanText.js';

/** Child accounts belong to the squad's leader. They have no email, password or photo, only a first name and a flag colour. */
/** Flag colours. The same list, with the pictures in public/flags, is in herd-search-vite/src/kids/flags.ts. */
const FLAGS = { red: '#ff5a5f', orange: '#ff9f43', yellow: '#ffd93d', green: '#4cd97b', teal: '#2ed9c3', blue: '#4da3ff', purple: '#a97bff', pink: '#ff7ac3' };
const CODE_LIFE_MS = 30 * 60 * 1000;
const COME_BACK_GAP_MS = 30 * 1000;
const KEEP_AFTER_PASS_ENDS_MS = 30 * 24 * 60 * 60 * 1000;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // none that look alike

const hash = (text) => createHash('sha256').update(String(text)).digest('hex');
const invites = (db) => db.collection('childInvites');
const users = (db) => db.collection('users');
const validId = (id) => typeof id === 'string' && /^[\w-]{1,128}$/.test(id);
const firstName = (user, fallback) => String(user?.displayName || fallback).trim().split(' ')[0].slice(0, 30);

export const spacesIn = (leader, squad) => (isActiveSub(leader) ? TIER_LIMITS[leader.tier] ?? 0 : 0) + 1 - (squad.members || []).length;

/** Every child account a person has. Read inside the transaction that acts on them. */
export const childrenOf = async (reader, db, parentUid) => (await reader.get(users(db).where('parentUid', '==', parentUid))).docs;

/** After the user document has gone: ends the child's sign-in, which signs their phone out. */
export async function deleteChildLogins(admin, uids) {
    if (uids.length > 0) await admin.auth().deleteUsers(uids);
}

/** Reads the leader and squad, and refuses anyone who may not add a child. */
async function readLeadersSquad(tx, db, uid) {
    const leader = (await tx.get(users(db).doc(uid))).data();
    const squadRef = leader?.squadId ? db.collection('squads').doc(leader.squadId) : null;
    const squad = squadRef ? (await tx.get(squadRef)).data() : null;
    if (!squad || squad.ownerId !== uid) throw httpError(403, 'Only the squad leader can add a child.');
    if (!isActiveSub(leader)) throw httpError(403, 'You need a plan to add a child to your squad.');
    return { leader, squad, squadRef };
}

/** A code for one phone. With `childUid` it moves a child who is already in the squad to another phone. */
export async function createChildInvite(db, uid, { childUid }) {
    const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    const ref = invites(db).doc();
    const now = Date.now();
    await db.runTransaction(async (tx) => {
        const { leader, squad } = await readLeadersSquad(tx, db, uid);
        const old = await tx.get(invites(db).where('parentUid', '==', uid));
        let name = null;
        if (childUid) {
            const child = validId(childUid) ? (await tx.get(users(db).doc(childUid))).data() : null;
            if (child?.parentUid !== uid) throw httpError(404, 'That child is not in your squad.');
            name = child.displayName;
        } else if (spacesIn(leader, squad) < 1) {
            throw httpError(409, 'Your squad is full. Upgrade your plan to add your child.');
        }
        old.docs.forEach((d) => tx.delete(d.ref));
        tx.set(ref, { parentUid: uid, parentName: firstName(leader, 'Your grown-up'), code, status: 'waiting', createdAt: now, expiresAt: now + CODE_LIFE_MS, childUid: childUid || null, childName: name });
    });
    return { inviteId: ref.id, code };
}

/** The child's phone has no account yet, so it gets a secret to ask about its own request with. */
export async function enterChildCode(db, { code }) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const wrong = () => httpError(404, 'That code did not work. Check it, or ask your grown-up for a new one.');
    if (clean.length !== 8) throw wrong();
    const secret = randomBytes(32).toString('hex');
    return db.runTransaction(async (tx) => {
        const found = (await tx.get(invites(db).where('code', '==', clean).limit(1))).docs[0];
        const invite = found?.data();
        if (!invite || invite.status !== 'waiting' || invite.expiresAt < Date.now()) throw wrong();
        tx.update(found.ref, { status: 'entered', enteredAt: Date.now(), secretHash: hash(secret) });
        return { inviteId: found.id, secret, parentName: invite.parentName };
    });
}

/** What the child's phone asks while it waits. The answer turns into a sign-in once the parent has said yes. */
export async function checkChildCode(admin, db, { inviteId, secret }) {
    const invite = validId(inviteId) ? (await invites(db).doc(inviteId).get()).data() : null;
    if (!invite || invite.secretHash !== hash(secret) || invite.expiresAt < Date.now()) return { status: 'ended' };
    if (invite.status !== 'accepted') return { status: 'waiting' };
    return { status: 'accepted', token: await admin.auth().createCustomToken(invite.childUid, { child: true }) };
}

export async function cancelChildInvite(db, uid, { inviteId }) {
    if (!validId(inviteId)) throw httpError(400, 'Invalid request');
    const snap = await invites(db).doc(inviteId).get();
    if (snap.data()?.parentUid === uid) await snap.ref.delete();
}

/** The parent has named the child and agreed. Creates the account and takes a space in the squad. */
export async function approveChild(admin, db, uid, { inviteId, name, color, agreed }) {
    if (!validId(inviteId)) throw httpError(400, 'Invalid request');
    const ref = invites(db).doc(inviteId);
    const waiting = (await ref.get()).data();
    if (waiting?.parentUid === uid && waiting.childUid) {
        await admin.auth().revokeRefreshTokens(waiting.childUid); // the old phone stops
        await db.runTransaction(async (tx) => {
            const invite = (await tx.get(ref)).data();
            if (invite?.status !== 'entered' || invite.expiresAt < Date.now()) throw httpError(409, 'That code has run out. Make a new one.');
            tx.update(ref, { status: 'accepted' });
        });
        return { childUid: waiting.childUid };
    }

    const cleanName = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!cleanName) throw httpError(400, 'Give your child a name.');
    if (isOffensive(cleanName)) throw httpError(400, 'Please choose a different name.');
    if (!Object.hasOwn(FLAGS, color)) throw httpError(400, 'Choose a colour.');
    if (agreed !== true) throw httpError(400, 'Please confirm that you are their parent or guardian.');

    const childUid = `child_${randomUUID()}`;
    await admin.auth().createUser({ uid: childUid });
    try {
        await admin.auth().setCustomUserClaims(childUid, { child: true });
        await db.runTransaction(async (tx) => {
            const { leader, squad, squadRef } = await readLeadersSquad(tx, db, uid);
            const invite = (await tx.get(ref)).data();
            if (invite?.parentUid !== uid || invite.status !== 'entered' || invite.expiresAt < Date.now()) {
                throw httpError(409, 'That code has run out. Make a new one.');
            }
            if (spacesIn(leader, squad) < 1) throw httpError(409, 'Your squad is full. Upgrade your plan to add your child.');
            const now = Date.now();
            tx.set(users(db).doc(childUid), {
                uid: childUid, displayName: cleanName, isChild: true, parentUid: uid, parentAgreedAt: now,
                avatarColor: FLAGS[color], photoURL: `/flags/${color}.svg`,
                tier: 'free', friends: [], squadId: squadRef.id, squadOwnerId: uid,
                location: null, currentArea: 'unknown', lastKnownArea: 'unknown', useGps: true, hasSeenWelcome: true, staleNotificationSent: false,
                notificationPrefs: { enabled: true, friendCheckIns: false, squadVotes: true, squadChat: false, friendRequests: false, scheduleReminders: true },
                createdAt: now,
            });
            tx.update(squadRef, { members: [...squad.members, childUid] });
            tx.update(ref, { status: 'accepted', childUid });
            tx.set(squadRef.collection('messages').doc(), {
                senderId: 'system', senderName: 'System', type: 'status_update', createdAt: now,
                content: `${firstName(leader, 'The squad leader')} added ${cleanName} to the squad 🚩 This is a child's account. They cannot see this chat.`,
            });
        });
    } catch (err) {
        await deleteChildLogins(admin, [childUid]).catch(() => {});
        throw err;
    }
    return { childUid };
}

/** Deletes the child's account and everything held about them, and frees their space. Only their own parent may. */
export async function removeChild(admin, db, uid, { childUid }) {
    if (!validId(childUid)) throw httpError(400, 'Invalid request');
    const ref = users(db).doc(childUid);
    await db.runTransaction(async (tx) => {
        const child = (await tx.get(ref)).data();
        if (!child?.isChild || child.parentUid !== uid) throw httpError(403, 'Only their parent can remove this child.');
        const squadRef = db.collection('squads').doc(child.squadId);
        const squad = (await tx.get(squadRef)).data();
        if (squad) {
            tx.update(squadRef, { members: (squad.members || []).filter((m) => m !== childUid) });
            tx.set(squadRef.collection('messages').doc(), {
                senderId: 'system', senderName: 'System', type: 'status_update', createdAt: Date.now(), content: `${child.displayName} was removed from the squad.`,
            });
        }
        tx.delete(ref);
    });
    await deleteChildLogins(admin, [childUid]);
}

/** Tells the child where their parent is now. The wording is fixed here, so nothing else can be sent this way. */
export async function askChildBack(db, uid, { childUid }) {
    if (!validId(childUid)) throw httpError(400, 'Invalid request');
    return db.runTransaction(async (tx) => {
        const [parentSnap, childSnap] = await tx.getAll(users(db).doc(uid), users(db).doc(childUid));
        const parent = parentSnap.data(), child = childSnap.data();
        if (!child?.isChild || child.parentUid !== uid) throw httpError(403, 'Only their parent can do this.');
        const now = Date.now();
        if (now - (child.comeBack?.at || 0) < COME_BACK_GAP_MS) throw httpError(429, 'You have only just told them. Give it half a minute.');
        const known = parent.currentArea && !['unknown', 'Out of bounds', 'The Wilds'].includes(parent.currentArea);
        const area = known ? String(parent.currentArea).slice(0, 60) : null;
        const from = firstName(parent, 'Your grown-up');
        // Sent even in Ghost Mode: the parent chose to be found when they pressed the button
        tx.update(childSnap.ref, { comeBack: { at: now, from, area, location: known && parent.location ? parent.location : null, seenAt: parent.lastUpdate || null } });
        return { area, from, childName: child.displayName };
    });
}

/**
 * Clears out what is no longer needed: used and expired codes, and children whose parent has gone, no longer leads
 * their squad, or has had no plan for 30 days.
 */
export async function pruneChildAccounts(admin, db, now = Date.now()) {
    const old = await invites(db).where('expiresAt', '<', now).limit(200).get();
    await Promise.all(old.docs.map((d) => d.ref.delete()));
    const kids = (await users(db).where('isChild', '==', true).get()).docs;
    if (kids.length === 0) return 0;
    const parentIds = [...new Set(kids.map((k) => k.data().parentUid))];
    const parents = new Map((await db.getAll(...parentIds.map((id) => users(db).doc(id)))).map((s) => [s.id, s.data()]));
    const finished = kids.filter((k) => {
        const { parentUid, squadId, createdAt } = k.data(), parent = parents.get(parentUid);
        if (!parent || parent.squadId !== squadId || parent.squadOwnerId !== parentUid) return true;
        return !parent.isDev && Math.max(parent.subscriptionExpiry || 0, createdAt || 0) < now - KEEP_AFTER_PASS_ENDS_MS;
    });
    for (const k of finished) await removeChild(admin, db, k.data().parentUid, { childUid: k.id }).catch((err) => console.error('Child clean-up failed:', err));
    return finished.length;
}
