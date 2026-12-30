import { ADMIN_UIDS } from './firebaseAdmin.js';

export const REPORT_REASONS = ['harassment', 'hate', 'sexual', 'violence', 'spam', 'impersonation', 'other'];
const REPORTS_PER_DAY = 10;
const REQUEST_COLLECTIONS = ['friendRequests', 'squadInvites', 'squadJoinRequests'];

export function httpError(statusCode, message) {
    return Object.assign(new Error(message), { statusCode });
}

// The security rules look blocks up by this same id
export const blockRef = (db, blocker, blocked) => db.collection('blocks').doc(`${blocker}_${blocked}`);

/** Which of `others` are blocked by `uid`, and which have blocked `uid`. Pass a transaction so a new block cannot slip past. */
export async function findBlocks(reader, db, uid, others) {
    const people = others.filter((o) => o && o !== uid);
    if (people.length === 0) return { byMe: false, any: false };
    const snaps = await reader.getAll(
        ...people.map((o) => blockRef(db, uid, o)),
        ...people.map((o) => blockRef(db, o, uid))
    );
    return { byMe: snaps.slice(0, people.length).some((s) => s.exists), any: snaps.some((s) => s.exists) };
}

/** Ends every connection between two people: friendship, pending requests and a shared squad. */
export async function blockUser(db, FieldValue, uid, targetUid) {
    if (typeof targetUid !== 'string' || !targetUid || targetUid.includes('/') || targetUid === uid) {
        throw httpError(400, 'Invalid targetUid');
    }
    const users = db.collection('users');
    return db.runTransaction(async (tx) => {
        const [meSnap, targetSnap] = await tx.getAll(users.doc(uid), users.doc(targetUid));
        if (!meSnap.exists || !targetSnap.exists) throw httpError(404, 'That person no longer has an account');
        const me = meSnap.data();
        const target = targetSnap.data();
        if (target.isChild) throw httpError(409, "A child's account cannot be blocked. Their parent can remove it.");

        const pending = await Promise.all(REQUEST_COLLECTIONS.flatMap((name) => [[uid, targetUid], [targetUid, uid]].map(
            ([from, to]) => tx.get(db.collection(name).where('from', '==', from).where('to', '==', to))
        )));

        const squadRef = me.squadId ? db.collection('squads').doc(me.squadId) : null;
        const squad = squadRef ? (await tx.get(squadRef)).data() : null;
        const members = squad?.members || [];
        const shared = members.includes(uid) && members.includes(targetUid);

        tx.set(blockRef(db, uid, targetUid), {
            blocker: uid,
            blocked: targetUid,
            blockedName: String(target.displayName || 'Someone').slice(0, 60),
            createdAt: Date.now(),
        });
        const meUpdate = { friends: FieldValue.arrayRemove(targetUid) };
        const targetUpdate = { friends: FieldValue.arrayRemove(uid) };
        for (const snap of pending) snap.docs.forEach((d) => tx.delete(d.ref));

        let leftSquad = false;
        if (shared) {
            // A leader keeps the squad and the blocked person goes. Anyone else leaves, because only the leader may remove people.
            const iLead = squad.ownerId === uid;
            leftSquad = !iLead;
            const mover = iLead ? targetUid : uid;
            const solo = db.collection('squads').doc();
            tx.set(solo, { ownerId: mover, members: [mover], pendingMembers: [], createdAt: Date.now() });
            tx.update(squadRef, { members: members.filter((m) => m !== mover) });
            Object.assign(iLead ? targetUpdate : meUpdate, { squadId: solo.id, squadOwnerId: mover });
            const name = String((iLead ? target : me).displayName || 'Someone').split(' ')[0];
            tx.set(squadRef.collection('messages').doc(), {
                senderId: 'system',
                senderName: 'System',
                content: iLead ? `${name} was removed from the squad.` : `${name} left the squad.`,
                type: 'status_update',
                createdAt: Date.now(),
            });
        }
        tx.update(meSnap.ref, meUpdate);
        tx.update(targetSnap.ref, targetUpdate);
        return { leftSquad };
    });
}

/** Saves a report for the admins. The message text is copied from the database, so nobody can make up what was said. */
export async function reportUser(db, reporterUid, { targetUid, squadId, messageId, reason, details }) {
    if (!REPORT_REASONS.includes(reason)) throw httpError(400, 'Choose a reason for the report');

    const recent = await db.collection('reports').where('reporterUid', '==', reporterUid).get();
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    if (recent.docs.filter((d) => d.data().createdAt > dayAgo).length >= REPORTS_PER_DAY) {
        throw httpError(429, 'You have sent a lot of reports today. Please use Contact Support if you need more help.');
    }

    let reportedUid = targetUid;
    let message = {};
    if (messageId !== undefined) {
        if ([squadId, messageId].some((id) => typeof id !== 'string' || !id || id.includes('/'))) throw httpError(400, 'Invalid message');
        const squadRef = db.collection('squads').doc(squadId);
        const [squadSnap, msgSnap] = await db.getAll(squadRef, squadRef.collection('messages').doc(messageId));
        if (!(squadSnap.data()?.members || []).includes(reporterUid)) throw httpError(403, 'You are not in that squad');
        if (!msgSnap.exists) throw httpError(404, 'That message no longer exists');
        const m = msgSnap.data();
        reportedUid = m.senderId;
        message = { squadId, messageId, messageContent: String(m.content || '').slice(0, 1000), messageSentAt: m.createdAt || null };
    }
    if (typeof reportedUid !== 'string' || !reportedUid || reportedUid.includes('/') || reportedUid === reporterUid) {
        throw httpError(400, 'Invalid targetUid');
    }

    const [reporter, reported] = await db.getAll(...[reporterUid, reportedUid].map((u) => db.collection('users').doc(u)));
    if (!reported.exists) throw httpError(404, 'That person no longer has an account');
    const ref = await db.collection('reports').add({
        reporterUid,
        reporterName: reporter.data()?.displayName || 'Someone',
        reportedUid,
        reportedName: reported.data().displayName || 'Someone',
        reason,
        details: String(details || '').trim().slice(0, 1000),
        ...message,
        status: 'open',
        createdAt: Date.now(),
    });
    return { id: ref.id, admins: ADMIN_UIDS };
}

/** Admin only: closes a report, and can take the reported message down (including where replies quote it). */
export async function resolveReport(db, adminUid, { reportId, removeMessage }) {
    if (typeof reportId !== 'string' || !reportId || reportId.includes('/')) throw httpError(400, 'Invalid reportId');
    const ref = db.collection('reports').doc(reportId);
    const report = (await ref.get()).data();
    if (!report) throw httpError(404, 'Report not found');
    const batch = db.batch();
    if (removeMessage && report.messageId) {
        const messages = db.collection('squads').doc(report.squadId).collection('messages');
        const quotes = await messages.where('replyToId', '==', report.messageId).get();
        batch.delete(messages.doc(report.messageId));
        quotes.docs.forEach((d) => batch.update(d.ref, { replyToContent: 'Message removed' }));
    }
    batch.update(ref, {
        status: 'closed',
        outcome: removeMessage && report.messageId ? 'message_removed' : 'reviewed',
        resolvedBy: adminUid,
        resolvedAt: Date.now(),
    });
    await batch.commit();
}
