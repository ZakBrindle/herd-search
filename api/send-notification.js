import { getDb, getFirebaseAdmin, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { handleCors } from './_lib/http.js';

const TYPE_TO_PREF_KEY = {
    friend_checkin: 'friendCheckIns',
    squad_vote: 'squadVotes',
    vote_started: 'squadVotes',
    vote_ended: 'squadVotes',
    squad_chat: 'squadChat',
    friend_request: 'friendRequests',
    squad_invite: 'friendRequests',
    squad_request: 'friendRequests',
    schedule_reminder: 'scheduleReminders',
};

/** All a child account is ever sent. Chat and friend requests are not for them. */
const CHILD_TYPES = new Set(['come_back', 'squad_vote', 'vote_started', 'vote_ended', 'schedule_reminder']);

const INVALID_TOKEN_CODES = new Set([
    'messaging/registration-token-not-registered',
    'messaging/invalid-registration-token',
    'messaging/mismatched-credential',
]);

// Notifications may only open pages inside the app, never an outside site
function safePath(url) {
    return typeof url === 'string' && /^\/(?![/\\])/.test(url) ? url : '/';
}

// These can reach people who are not friends yet, so the sender does not get to choose the wording
const REQUEST_TYPES = {
    friend_request: { collection: 'friendRequests', title: 'New Friend Request! 👥', body: (n) => `${n} sent you a friend request!` },
    squad_invite: { collection: 'squadInvites', title: 'Squad Invite! 🤝', body: (n) => `${n} invited you to join their squad!` },
    squad_request: { collection: 'squadJoinRequests', title: 'New Squad Request! 🛡️', body: (n) => `${n} wants to join your squad.` },
};

function extractUserTokens(userData) {
    const tokens = new Set();
    if (Array.isArray(userData?.fcmTokens)) {
        for (const t of userData.fcmTokens) {
            if (typeof t === 'string' && t.trim()) tokens.add(t.trim());
        }
    }
    if (typeof userData?.fcmToken === 'string' && userData.fcmToken.trim()) {
        tokens.add(userData.fcmToken.trim());
    }
    return Array.from(tokens);
}

function isNotificationAllowed(userData, type) {
    if (userData?.isChild && !CHILD_TYPES.has(type)) return false;
    const prefs = userData?.notificationPrefs;
    if (!prefs || typeof prefs !== 'object') return true;
    if (prefs.enabled === false) return false;
    const prefKey = TYPE_TO_PREF_KEY[type];
    if (prefKey && prefs[prefKey] === false) return false;
    return true;
}

export async function dispatchPushToUsers({ db, messaging, recipientUids, type, title, body, data = {} }) {
    const uniqueUids = Array.from(new Set(recipientUids.filter((u) => typeof u === 'string' && u.length > 0))).slice(0, 50);
    if (uniqueUids.length === 0) {
        return { successCount: 0, failureCount: 0, skippedCount: 0 };
    }

    const userRefs = uniqueUids.map((uid) => db.collection('users').doc(uid));
    const userSnaps = await db.getAll(...userRefs);

    const tokenOwnerMap = new Map();
    let skippedCount = 0;

    for (const snap of userSnaps) {
        if (!snap.exists) continue;
        const userData = snap.data();
        if (!isNotificationAllowed(userData, type)) {
            skippedCount += 1;
            continue;
        }
        const tokens = extractUserTokens(userData);
        for (const token of tokens) {
            tokenOwnerMap.set(token, snap.id);
        }
    }

    const tokens = Array.from(tokenOwnerMap.keys());
    if (tokens.length === 0) {
        return { successCount: 0, failureCount: 0, skippedCount };
    }

    const stringData = {
        type: String(type || 'general'),
        url: safePath(data?.url),
    };
    for (const [k, v] of Object.entries(data || {})) {
        if (k !== 'url' && v !== undefined && v !== null) {
            stringData[k] = String(v);
        }
    }

    const message = {
        notification: {
            title: String(title).slice(0, 120),
            body: String(body).slice(0, 240),
        },
        data: stringData,
        tokens,
        webpush: {
            headers: {
                Urgency: 'high',
            },
            notification: {
                title: String(title).slice(0, 120),
                body: String(body).slice(0, 240),
                icon: '/logo-main.png',
                badge: '/logo-main.png',
                tag: stringData.tag || stringData.type,
            },
            fcmOptions: {
                link: stringData.url,
            },
        },
        android: {
            priority: 'high',
            notification: {
                sound: 'default',
                channelId: 'herd_search_alerts',
            },
        },
        apns: {
            payload: {
                aps: {
                    sound: 'default',
                    badge: 1,
                },
            },
        },
    };

    const response = await messaging.sendEachForMulticast(message);

    // Prune dead / unregistered tokens back to Firestore
    const deadByUser = new Map();
    response.responses.forEach((resp, idx) => {
        if (!resp.success && resp.error && INVALID_TOKEN_CODES.has(resp.error.code)) {
            const badToken = tokens[idx];
            const ownerUid = tokenOwnerMap.get(badToken);
            if (ownerUid) {
                if (!deadByUser.has(ownerUid)) deadByUser.set(ownerUid, []);
                deadByUser.get(ownerUid).push(badToken);
            }
        }
    });

    if (deadByUser.size > 0) {
        const admin = getFirebaseAdmin();
        await Promise.all(
            Array.from(deadByUser.entries()).map(async ([uid, badTokens]) => {
                const ref = db.collection('users').doc(uid);
                const snap = await ref.get();
                if (!snap.exists) return;
                const d = snap.data();
                const updatePayload = {
                    fcmTokens: admin.firestore.FieldValue.arrayRemove(...badTokens),
                };
                if (d?.fcmToken && badTokens.includes(d.fcmToken)) {
                    updatePayload.fcmToken = admin.firestore.FieldValue.delete();
                }
                await ref.update(updatePayload).catch(() => {});
            })
        );
    }

    return {
        successCount: response.successCount,
        failureCount: response.failureCount,
        skippedCount,
    };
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

    const { type: askedType, squadId, recipientUids, data } = req.body || {};
    let { title, body } = req.body || {};
    // Only the server says when a parent wants their child back, so nobody else can make a child go somewhere
    const type = !askedType || askedType === 'come_back' ? 'general' : askedType;

    if (!title || !body || typeof title !== 'string' || typeof body !== 'string') {
        return res.status(400).json({ error: 'Missing title or body' });
    }

    const db = getDb();
    const messaging = getFirebaseAdmin().messaging();

    try {
        let targetUids = [];

        if (type === 'test') {
            // Allow an authenticated user to send a real end-to-end test push to their own registered device(s)
            targetUids = [authUser.uid];
            // The Android app asks for time to go to the home screen, because open apps get no tray alert
            if (req.body.wait === true) await new Promise((done) => setTimeout(done, 7000));
        } else if (squadId && typeof squadId === 'string') {
            const squadSnap = await db.collection('squads').doc(squadId).get();
            if (!squadSnap.exists) {
                return res.status(404).json({ error: 'Squad not found' });
            }
            const members = squadSnap.data()?.members || [];
            if (!authUser.isAdmin && !members.includes(authUser.uid)) {
                return res.status(403).json({ error: 'You are not a member of this squad' });
            }
            targetUids = members.filter((uid) => uid !== authUser.uid);
        } else if (Array.isArray(recipientUids) && recipientUids.length > 0) {
            const filtered = recipientUids.filter((u) => typeof u === 'string' && u !== authUser.uid);

            if (authUser.isAdmin) {
                targetUids = filtered;
            } else if (Object.hasOwn(REQUEST_TYPES, type)) {
                const request = REQUEST_TYPES[type];
                const target = filtered[0];
                const pending = target
                    ? await db.collection(request.collection)
                          .where('from', '==', authUser.uid)
                          .where('to', '==', target)
                          .limit(1)
                          .get()
                    : null;
                if (pending && !pending.empty) {
                    const caller = await db.collection('users').doc(authUser.uid).get();
                    const name = String(caller.data()?.displayName || 'Someone').split(' ')[0].slice(0, 30);
                    title = request.title;
                    body = request.body(name);
                    targetUids = [target];
                }
            } else {
                // For any other notification (e.g., friend_checkin), restrict strictly to verified friends or squadmates
                const callerSnap = await db.collection('users').doc(authUser.uid).get();
                const callerData = callerSnap.exists ? callerSnap.data() : {};
                const allowedSet = new Set(Array.isArray(callerData?.friends) ? callerData.friends : []);

                if (callerData?.squadId) {
                    const sqSnap = await db.collection('squads').doc(callerData.squadId).get();
                    const sqMembers = sqSnap.exists ? sqSnap.data()?.members || [] : [];
                    sqMembers.forEach((m) => allowedSet.add(m));
                }

                targetUids = filtered.filter((uid) => allowedSet.has(uid));
            }
        } else {
            return res.status(400).json({ error: 'Provide squadId or recipientUids' });
        }

        const result = await dispatchPushToUsers({
            db,
            messaging,
            recipientUids: targetUids,
            type,
            title,
            body,
            data,
        });

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error('Error sending notification:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};
