import { TIER_LIMITS, getDb, isActiveSub, getFirebaseAdmin, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { revokeApple } from './_lib/appleSignIn.js';
import { childrenOf, deleteChildLogins } from './_lib/children.js';
import { handleCors } from './_lib/http.js';
import { endPlanIfOver } from './_lib/plans.js';
import { blockRef, blockUser, findBlocks, httpError, reportUser, resolveReport } from './_lib/safety.js';
import { dispatchPushToUsers } from './send-notification.js';

function getEffectiveLimit(ownerData) {
    if (!isActiveSub(ownerData)) return 0;
    const tier = ownerData.tier || 'free';
    return TIER_LIMITS[tier] ?? 0;
}

/**
 * Child accounts always belong to the leader of the squad they are in. When that person goes, their children's accounts
 * go too, so a child is never left sharing their location with a squad their parent is not in.
 * Returns the children removed, whose sign-ins the caller must end once the transaction has worked.
 */
async function detachFromPreviousSquadTx(tx, db, uid, userData, newSquadId) {
    const oldSquadId = userData?.squadId;
    if (!oldSquadId || oldSquadId === newSquadId) return [];

    const oldSquadRef = db.collection('squads').doc(oldSquadId);
    const oldSquadSnap = await tx.get(oldSquadRef);
    if (!oldSquadSnap.exists) return [];

    const oldSquad = oldSquadSnap.data();
    const children = await childrenOf(tx, db, uid);
    const childUids = children.map((c) => c.id);
    const remainingMembers = (oldSquad.members || []).filter((m) => m !== uid && !childUids.includes(m));
    children.forEach((c) => tx.delete(c.ref));

    if (oldSquad.ownerId === uid) {
        if (remainingMembers.length === 0) {
            tx.delete(oldSquadRef);
        } else {
            // Transfer ownership to the next member instead of leaving a headless zombie squad
            const nextOwner = remainingMembers[0];
            tx.update(oldSquadRef, {
                ownerId: nextOwner,
                members: remainingMembers,
            });
            for (const memberUid of remainingMembers) {
                tx.update(db.collection('users').doc(memberUid), {
                    squadOwnerId: nextOwner,
                });
            }
        }
    } else {
        tx.update(oldSquadRef, {
            members: remainingMembers,
        });
    }
    return childUids;
}

export default async (req, res) => {
    if (handleCors(req, res)) return;

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    let authUser;
    try {
        authUser = await verifyFirebaseAuth(req);
    } catch (err) {
        return res.status(err.statusCode || 401).json({ error: err.message });
    }

    const { action, ...payload } = req.body || {};
    const db = getDb();
    const admin = getFirebaseAdmin();
    const FieldValue = admin.firestore.FieldValue;

    // Filled inside a transaction and acted on after it. A retried transaction sets it again.
    let removedChildren = [];
    const endChildSignIns = () => deleteChildLogins(admin, removedChildren);

    try {
        switch (action) {
            case 'acceptFriendRequest': {
                const { requestId } = payload;
                if (!requestId) return res.status(400).json({ error: 'Missing requestId' });

                const reqRef = db.collection('friendRequests').doc(requestId);
                await db.runTransaction(async (tx) => {
                    const reqSnap = await tx.get(reqRef);
                    if (!reqSnap.exists) {
                        const err = new Error('Friend request not found');
                        err.statusCode = 404;
                        throw err;
                    }
                    const reqData = reqSnap.data();
                    if (reqData.to !== authUser.uid) {
                        const err = new Error('Not authorized to accept this friend request');
                        err.statusCode = 403;
                        throw err;
                    }

                    if (reqData.from === authUser.uid || (reqData.status && reqData.status !== 'pending')) {
                        const err = new Error('This friend request is no longer active');
                        err.statusCode = 409;
                        throw err;
                    }

                    const fromUid = reqData.from;
                    if ((await findBlocks(tx, db, authUser.uid, [fromUid])).any) {
                        throw httpError(409, 'This friend request is no longer active');
                    }
                    tx.update(db.collection('users').doc(authUser.uid), {
                        friends: FieldValue.arrayUnion(fromUid),
                    });
                    tx.update(db.collection('users').doc(fromUid), {
                        friends: FieldValue.arrayUnion(authUser.uid),
                    });
                    tx.delete(reqRef);
                });

                return res.status(200).json({ ok: true });
            }

            case 'removeFriend': {
                const { friendUid } = payload;
                if (!friendUid || friendUid === authUser.uid) {
                    return res.status(400).json({ error: 'Invalid friendUid' });
                }

                const friendRef = db.collection('users').doc(friendUid);
                const batch = db.batch();
                batch.update(db.collection('users').doc(authUser.uid), {
                    friends: FieldValue.arrayRemove(friendUid),
                });
                // The friend may have deleted their account
                if ((await friendRef.get()).exists) {
                    batch.update(friendRef, {
                        friends: FieldValue.arrayRemove(authUser.uid),
                    });
                }
                await batch.commit();

                return res.status(200).json({ ok: true });
            }

            case 'acceptSquadInvite': {
                const { inviteId, friendRequestId } = payload;
                if (!inviteId) return res.status(400).json({ error: 'Missing inviteId' });

                const invRef = db.collection('squadInvites').doc(inviteId);

                await db.runTransaction(async (tx) => {
                    const invSnap = await tx.get(invRef);
                    if (!invSnap.exists) {
                        const err = new Error('Squad invite not found');
                        err.statusCode = 404;
                        throw err;
                    }
                    const invData = invSnap.data();
                    if (invData.to !== authUser.uid) {
                        const err = new Error('Not authorized to accept this invite');
                        err.statusCode = 403;
                        throw err;
                    }

                    const targetSquadRef = db.collection('squads').doc(invData.squadId);
                    const targetSquadSnap = await tx.get(targetSquadRef);
                    if (!targetSquadSnap.exists) {
                        tx.delete(invRef);
                        const err = new Error('That squad no longer exists');
                        err.statusCode = 404;
                        throw err;
                    }

                    const targetSquad = targetSquadSnap.data();
                    // Anyone can create an invite document, so only one from the squad's own leader counts
                    if (invData.from !== targetSquad.ownerId || (invData.status && invData.status !== 'pending')) {
                        const err = new Error('This squad invite is no longer valid');
                        err.statusCode = 403;
                        throw err;
                    }
                    const ownerSnap = await tx.get(db.collection('users').doc(targetSquad.ownerId));
                    const ownerData = ownerSnap.exists ? ownerSnap.data() : null;
                    const limit = getEffectiveLimit(ownerData);
                    const currentMembers = targetSquad.members || [];

                    if (!currentMembers.includes(authUser.uid) && currentMembers.length >= limit + 1) {
                        const err = new Error('This squad is already full for its current plan.');
                        err.statusCode = 409;
                        throw err;
                    }

                    const blocks = await findBlocks(tx, db, authUser.uid, currentMembers);
                    if (blocks.any) {
                        throw httpError(409, blocks.byMe ? 'Someone you have blocked is in this squad.' : 'You cannot join this squad.');
                    }

                    const meRef = db.collection('users').doc(authUser.uid);
                    const meSnap = await tx.get(meRef);
                    const meData = meSnap.exists ? meSnap.data() : {};

                    // Firestore needs every read before the first write, so load the linked friend request first
                    const frRef = friendRequestId ? db.collection('friendRequests').doc(friendRequestId) : null;
                    const frSnap = frRef ? await tx.get(frRef) : null;

                    // Cleanly leave previous squad so user is never in two squads or leaves a zombie squad
                    removedChildren = await detachFromPreviousSquadTx(tx, db, authUser.uid, meData, invData.squadId);

                    // If linked friend request was also supplied, accept friendship atomically
                    if (frSnap?.exists && frSnap.data().to === authUser.uid && frSnap.data().from === invData.from) {
                        const fromUid = frSnap.data().from;
                        tx.update(meRef, { friends: FieldValue.arrayUnion(fromUid) });
                        tx.update(db.collection('users').doc(fromUid), { friends: FieldValue.arrayUnion(authUser.uid) });
                        tx.delete(frRef);
                    }

                    tx.update(targetSquadRef, {
                        members: FieldValue.arrayUnion(authUser.uid),
                    });
                    tx.update(meRef, {
                        squadId: invData.squadId,
                        squadOwnerId: targetSquad.ownerId,
                    });
                    tx.delete(invRef);

                    const msgRef = targetSquadRef.collection('messages').doc();
                    const firstName = (meData.displayName || authUser.name || 'Someone').split(' ')[0];
                    tx.set(msgRef, {
                        senderId: 'system',
                        senderName: 'System',
                        content: `${firstName} joined the squad! 🎉`,
                        type: 'status_update',
                        createdAt: Date.now(),
                    });
                });
                await endChildSignIns();

                return res.status(200).json({ ok: true });
            }

            case 'acceptSquadJoinRequest': {
                const { requestId } = payload;
                if (!requestId) return res.status(400).json({ error: 'Missing requestId' });

                const reqRef = db.collection('squadJoinRequests').doc(requestId);

                await db.runTransaction(async (tx) => {
                    const reqSnap = await tx.get(reqRef);
                    if (!reqSnap.exists) {
                        const err = new Error('Join request not found');
                        err.statusCode = 404;
                        throw err;
                    }
                    const reqData = reqSnap.data();
                    if (reqData.to !== authUser.uid) {
                        const err = new Error('Only the squad leader can accept this request');
                        err.statusCode = 403;
                        throw err;
                    }

                    if (reqData.from === authUser.uid || (reqData.status && reqData.status !== 'pending')) {
                        const err = new Error('This join request is no longer active');
                        err.statusCode = 409;
                        throw err;
                    }

                    const ownerRef = db.collection('users').doc(authUser.uid);
                    const ownerSnap = await tx.get(ownerRef);
                    const ownerData = ownerSnap.exists ? ownerSnap.data() : null;
                    const squadId = reqData.squadId || ownerData?.squadId;

                    if (!squadId) {
                        const err = new Error('Squad not found');
                        err.statusCode = 404;
                        throw err;
                    }

                    const squadRef = db.collection('squads').doc(squadId);
                    const squadSnap = await tx.get(squadRef);
                    if (!squadSnap.exists || squadSnap.data().ownerId !== authUser.uid) {
                        const err = new Error('You are not the owner of this squad');
                        err.statusCode = 403;
                        throw err;
                    }

                    const limit = getEffectiveLimit(ownerData);
                    const currentMembers = squadSnap.data().members || [];
                    const requesterUid = reqData.from;

                    if (!currentMembers.includes(requesterUid) && currentMembers.length >= limit + 1) {
                        const err = new Error('Your squad is full. Upgrade your plan to add more friends.');
                        err.statusCode = 409;
                        throw err;
                    }

                    if ((await findBlocks(tx, db, requesterUid, currentMembers)).any) {
                        throw httpError(409, 'This person cannot join your squad.');
                    }

                    const requesterRef = db.collection('users').doc(requesterUid);
                    const requesterSnap = await tx.get(requesterRef);
                    const requesterData = requesterSnap.exists ? requesterSnap.data() : {};

                    removedChildren = await detachFromPreviousSquadTx(tx, db, requesterUid, requesterData, squadId);

                    // Make mutual friends + join squad atomically
                    tx.update(ownerRef, { friends: FieldValue.arrayUnion(requesterUid) });
                    tx.update(requesterRef, {
                        friends: FieldValue.arrayUnion(authUser.uid),
                        squadId,
                        squadOwnerId: authUser.uid,
                    });
                    tx.update(squadRef, {
                        members: FieldValue.arrayUnion(requesterUid),
                    });
                    tx.delete(reqRef);

                    const firstName = (requesterData.displayName || reqData.fromName || 'Someone').split(' ')[0];
                    const msgRef = squadRef.collection('messages').doc();
                    tx.set(msgRef, {
                        senderId: 'system',
                        senderName: 'System',
                        content: `${firstName} joined the squad! 🎉`,
                        type: 'status_update',
                        createdAt: Date.now(),
                    });
                });
                await endChildSignIns();

                return res.status(200).json({ ok: true });
            }

            case 'kickMember': {
                const { targetUid } = payload;
                if (!targetUid || targetUid === authUser.uid) {
                    return res.status(400).json({ error: 'Invalid targetUid' });
                }

                await db.runTransaction(async (tx) => {
                    const ownerSnap = await tx.get(db.collection('users').doc(authUser.uid));
                    const squadId = ownerSnap.data()?.squadId;
                    if (!squadId) {
                        const err = new Error('No squad found');
                        err.statusCode = 404;
                        throw err;
                    }

                    const squadRef = db.collection('squads').doc(squadId);
                    const squadSnap = await tx.get(squadRef);
                    if (!squadSnap.exists || squadSnap.data().ownerId !== authUser.uid) {
                        const err = new Error('Only the squad leader can kick members');
                        err.statusCode = 403;
                        throw err;
                    }

                    const targetRef = db.collection('users').doc(targetUid);
                    const targetSnap = await tx.get(targetRef);
                    if (!(squadSnap.data().members || []).includes(targetUid)) {
                        const err = new Error('That person is not in your squad');
                        err.statusCode = 409;
                        throw err;
                    }
                    if (targetSnap.data()?.isChild) throw httpError(409, 'Use Remove child account instead.');
                    const targetName = (targetSnap.data()?.displayName || 'A member').split(' ')[0];

                    // Create a fresh solo squad for the kicked user so they are NEVER orphaned!
                    const newSoloSquadRef = db.collection('squads').doc();
                    tx.set(newSoloSquadRef, {
                        ownerId: targetUid,
                        members: [targetUid],
                        pendingMembers: [],
                        createdAt: Date.now(),
                    });

                    tx.update(squadRef, {
                        members: FieldValue.arrayRemove(targetUid),
                    });
                    tx.update(targetRef, {
                        squadId: newSoloSquadRef.id,
                        squadOwnerId: targetUid,
                    });

                    const msgRef = squadRef.collection('messages').doc();
                    tx.set(msgRef, {
                        senderId: 'system',
                        senderName: 'System',
                        content: `${targetName} was removed from the squad.`,
                        type: 'status_update',
                        createdAt: Date.now(),
                    });
                });

                return res.status(200).json({ ok: true });
            }

            case 'leaveOrDisbandSquad': {
                const { transferToUid } = payload;
                await db.runTransaction(async (tx) => {
                    const meRef = db.collection('users').doc(authUser.uid);
                    const meSnap = await tx.get(meRef);
                    const meData = meSnap.data() || {};
                    const squadId = meData.squadId;
                    if (!squadId) return;

                    const squadRef = db.collection('squads').doc(squadId);
                    const squadSnap = await tx.get(squadRef);
                    if (!squadSnap.exists) return;

                    const squadData = squadSnap.data();
                    const members = squadData.members || [];
                    const children = await childrenOf(tx, db, authUser.uid);
                    const childUids = children.map((c) => c.id);
                    const others = members.filter((m) => m !== authUser.uid && !childUids.includes(m));
                    removedChildren = [];
                    const myName = (meData.displayName || authUser.name || 'Someone').split(' ')[0];

                    if (squadData.ownerId === authUser.uid) {
                        if (transferToUid && others.includes(transferToUid)) {
                            // Transfer leadership and move old owner to a fresh solo squad. Their children leave with them.
                            children.forEach((c) => tx.delete(c.ref));
                            removedChildren = childUids;
                            const newSoloRef = db.collection('squads').doc();
                            tx.set(newSoloRef, {
                                ownerId: authUser.uid,
                                members: [authUser.uid],
                                pendingMembers: [],
                                createdAt: Date.now(),
                            });
                            tx.update(squadRef, {
                                ownerId: transferToUid,
                                members: others,
                            });
                            for (const memberUid of others) {
                                tx.update(db.collection('users').doc(memberUid), {
                                    squadOwnerId: transferToUid,
                                });
                            }
                            tx.update(meRef, {
                                squadId: newSoloRef.id,
                                squadOwnerId: authUser.uid,
                            });
                            const msgRef = squadRef.collection('messages').doc();
                            tx.set(msgRef, {
                                senderId: 'system',
                                senderName: 'System',
                                content: `${myName} left the squad and transferred leadership.`,
                                type: 'status_update',
                                createdAt: Date.now(),
                            });
                        } else {
                            // Disband: give every other member their own fresh solo squad. The owner keeps their own children.
                            for (const memberUid of others) {
                                const soloRef = db.collection('squads').doc();
                                tx.set(soloRef, {
                                    ownerId: memberUid,
                                    members: [memberUid],
                                    pendingMembers: [],
                                    createdAt: Date.now(),
                                });
                                tx.update(db.collection('users').doc(memberUid), {
                                    squadId: soloRef.id,
                                    squadOwnerId: memberUid,
                                });
                            }
                            tx.update(squadRef, {
                                members: [authUser.uid, ...childUids],
                                pendingMembers: [],
                                activeVote: FieldValue.delete(),
                            });
                        }
                    } else {
                        // Regular member leaving -> move to fresh solo squad
                        const newSoloRef = db.collection('squads').doc();
                        tx.set(newSoloRef, {
                            ownerId: authUser.uid,
                            members: [authUser.uid],
                            pendingMembers: [],
                            createdAt: Date.now(),
                        });
                        tx.update(squadRef, {
                            members: others,
                        });
                        tx.update(meRef, {
                            squadId: newSoloRef.id,
                            squadOwnerId: authUser.uid,
                        });
                        const msgRef = squadRef.collection('messages').doc();
                        tx.set(msgRef, {
                            senderId: 'system',
                            senderName: 'System',
                            content: `${myName} left the squad.`,
                            type: 'status_update',
                            createdAt: Date.now(),
                        });
                    }
                });
                await endChildSignIns();

                return res.status(200).json({ ok: true });
            }

            // Sent by anyone in a squad whose leader's plan looks finished. The server decides whether it is.
            case 'endFinishedPlan': {
                const me = (await db.collection('users').doc(authUser.uid).get()).data();
                const squad = me?.squadId ? (await db.collection('squads').doc(me.squadId).get()).data() : null;
                const inSquad = squad?.members?.includes(authUser.uid);
                const removed = await endPlanIfOver(getFirebaseAdmin(), db, inSquad ? squad.ownerId : authUser.uid);
                return res.status(200).json({ ended: removed !== null, removed: removed ?? 0 });
            }

            case 'blockUser': {
                const result = await blockUser(db, FieldValue, authUser.uid, payload.targetUid);
                return res.status(200).json({ ok: true, ...result });
            }

            case 'unblockUser': {
                const { targetUid } = payload;
                if (typeof targetUid !== 'string' || !targetUid || targetUid.includes('/')) {
                    throw httpError(400, 'Invalid targetUid');
                }
                await blockRef(db, authUser.uid, targetUid).delete();
                return res.status(200).json({ ok: true });
            }

            case 'reportUser': {
                const { admins } = await reportUser(db, authUser.uid, payload);
                // The report is saved either way, so a failed alert must not look like a failed report
                await dispatchPushToUsers({
                    db,
                    messaging: admin.messaging(),
                    recipientUids: admins,
                    type: 'report',
                    title: 'New report 🛡️',
                    body: 'Someone has reported a person or message. Open the admin page to review it.',
                    data: { url: '/admin/support' },
                }).catch((err) => console.error('Report alert failed:', err));
                return res.status(200).json({ ok: true });
            }

            case 'resolveReport': {
                if (!authUser.isAdmin) throw httpError(403, 'Admins only');
                await resolveReport(db, authUser.uid, payload);
                return res.status(200).json({ ok: true });
            }

            case 'findUserByEmail': {
                // Looked up here so members' email addresses are never readable by other users
                const email = String(payload.email || '').trim().toLowerCase();
                const found = email ? await admin.auth().getUserByEmail(email).catch(() => null) : null;
                // An unverified address could belong to someone impersonating its real owner
                if (!found || !found.emailVerified) return res.status(200).json({ user: null });
                const blocks = await findBlocks(db, db, authUser.uid, [found.uid]);
                if (blocks.byMe) throw httpError(409, 'You have blocked this person. Unblock them in Profile first.');
                if (blocks.any) return res.status(200).json({ user: null });
                const snap = await db.collection('users').doc(found.uid).get();
                return res.status(200).json({ user: snap.exists ? { uid: found.uid } : null });
            }

            case 'startAppSession': {
                // Android signs in with Apple in the phone's own Firebase session. This passes that sign-in to the app's page.
                const { firebase, auth_time: signedInAt } = authUser.decoded;
                if (firebase?.sign_in_provider !== 'apple.com' || Date.now() / 1000 - signedInAt > 300) {
                    throw httpError(403, 'Please sign in with Apple again.');
                }
                return res.status(200).json({ token: await admin.auth().createCustomToken(authUser.uid) });
            }

            case 'deleteAccount': {
                // Full self-service account deletion for GDPR & App Store / Play Store compliance
                const meRef = db.collection('users').doc(authUser.uid);
                const meSnap = await meRef.get();
                const meData = meSnap.exists ? meSnap.data() : {};

                // 0. Delete what this user wrote or sent, so nothing is left behind
                const uid = authUser.uid;
                const owned = [
                    ['friendRequests', 'from'], ['friendRequests', 'to'],
                    ['squadInvites', 'from'], ['squadInvites', 'to'],
                    ['squadJoinRequests', 'from'], ['squadJoinRequests', 'to'],
                    ['support_tickets', 'userId'], ['feedback', 'uid'],
                    ['blocks', 'blocker'], ['blocks', 'blocked'],
                    ['reports', 'reporterUid'], ['reports', 'reportedUid'],
                    ['childInvites', 'parentUid'],
                ].map(([name, field]) => db.collection(name).where(field, '==', uid));
                if (meData?.squadId) {
                    owned.push(db.collection('squads').doc(meData.squadId).collection('messages').where('senderId', '==', uid));
                }
                const writer = db.bulkWriter();
                for (const snap of await Promise.all(owned.map((q) => q.get()))) {
                    snap.docs.forEach((d) => writer.delete(d.ref).catch(() => {}));
                }
                await writer.close();

                // 1. Remove from current squad cleanly, along with any child accounts
                if (meData?.squadId) {
                    await db.runTransaction(async (tx) => {
                        removedChildren = await detachFromPreviousSquadTx(tx, db, authUser.uid, meData, null);
                    });
                    await endChildSignIns();
                }

                // 2. Remove from friends' lists
                const friends = Array.isArray(meData?.friends) ? meData.friends : [];
                if (friends.length > 0) {
                    // One at a time, so a friend who already left does not block the rest
                    await Promise.all(friends.map((fUid) =>
                        db.collection('users').doc(fUid).update({
                            friends: FieldValue.arrayRemove(authUser.uid),
                        }).catch(() => {})
                    ));
                }

                // 3. Delete dailyStats subcollection, user doc, and public profile
                const dailyStatsSnap = await meRef.collection('dailyStats').get().catch(() => ({ docs: [] }));
                if (dailyStatsSnap.docs.length > 0) {
                    const statBatch = db.batch();
                    dailyStatsSnap.docs.forEach((d) => statBatch.delete(d.ref));
                    await statBatch.commit().catch(() => {});
                }

                await Promise.all([
                    meRef.delete().catch(() => {}),
                    db.collection('tentPins').doc(authUser.uid).delete().catch(() => {}),
                    db.collection('public').doc('user_profiles').collection('users').doc(authUser.uid).delete().catch(() => {}),
                ]);

                // 4. Disconnect their Apple account, if they use one, then delete the Firebase Auth account
                const appleDisconnected = await revokeApple(payload.apple);
                await admin.auth().deleteUser(authUser.uid);

                return res.status(200).json({ deleted: true, appleDisconnected });
            }

            default:
                return res.status(400).json({ error: `Unknown action: ${action}` });
        }
    } catch (error) {
        console.error(`Squad action (${action}) error:`, error);
        return res.status(error.statusCode || 500).json({ error: error.message || 'Action failed' });
    }
};
