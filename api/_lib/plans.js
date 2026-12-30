import { childrenOf, deleteChildLogins } from './children.js';

const PAID_TIERS = ['basic', 'standard', 'premium', 'festival', 'dev_tier_test'];

const hasEnded = (user, now) => typeof user?.subscriptionExpiry === 'number' && user.subscriptionExpiry <= now;

/**
 * When a plan has ended, its owner goes back to Free and their squad is emptied: grown-ups get a squad of their own,
 * child accounts are removed, and unanswered invites are withdrawn. The next plan starts with an empty squad, so it can
 * be any size. Safe to call at any time: it does nothing while the plan is running, or once this has been done.
 * Returns how many people were removed, or null if there was nothing to do.
 */
export async function endPlanIfOver(admin, db, uid, now = Date.now()) {
    const { FieldValue } = admin.firestore;
    const users = db.collection('users'), squads = db.collection('squads');
    let removedChildren = [];
    const removed = await db.runTransaction(async (tx) => {
        removedChildren = [];
        const userRef = users.doc(uid);
        const user = (await tx.get(userRef)).data();
        if (!hasEnded(user, now)) return null;

        const squadRef = user.squadId ? squads.doc(user.squadId) : null;
        const squad = squadRef ? (await tx.get(squadRef)).data() : null;
        const leads = squad?.ownerId === uid;
        const children = await childrenOf(tx, db, uid);
        const childUids = children.map((c) => c.id);
        const others = leads ? (squad.members || []).filter((m) => m !== uid && !childUids.includes(m)) : [];
        const otherSnaps = others.length > 0 ? await tx.getAll(...others.map((m) => users.doc(m))) : [];
        const invites = (await tx.get(db.collection('squadInvites').where('from', '==', uid).where('status', '==', 'pending'))).docs;
        const onFree = !user.tier || user.tier === 'free';
        if (onFree && others.length + children.length + invites.length === 0) return null;

        tx.update(userRef, { tier: 'free', tier_level: 'free' });
        invites.forEach((d) => tx.delete(d.ref));
        children.forEach((c) => tx.delete(c.ref));
        removedChildren = childUids;
        if (leads) {
            for (const snap of otherSnaps) {
                if (!snap.exists || snap.data().squadId !== squadRef.id) continue;
                const ownRef = squads.doc();
                tx.set(ownRef, { ownerId: snap.id, members: [snap.id], pendingMembers: [], createdAt: now });
                tx.update(snap.ref, { squadId: ownRef.id, squadOwnerId: snap.id });
            }
            tx.update(squadRef, { members: [uid], pendingMembers: [], activeVote: FieldValue.delete() });
        }
        return others.length + children.length;
    });
    await deleteChildLogins(admin, removedChildren);
    return removed;
}

/** Run by the timed job. `tell` lets each person know that their plan has ended. */
export async function endFinishedPlans(admin, db, tell, now = Date.now()) {
    const paid = (await db.collection('users').where('tier', 'in', PAID_TIERS).get()).docs;
    let ended = 0;
    for (const d of paid.filter((p) => hasEnded(p.data(), now))) {
        try {
            const removed = await endPlanIfOver(admin, db, d.id, now);
            if (removed === null) continue;
            ended += 1;
            await tell(d.id, removed);
        } catch (err) {
            console.error('Could not end a finished plan:', err);
        }
    }
    return ended;
}
