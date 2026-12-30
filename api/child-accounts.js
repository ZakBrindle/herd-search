import { getDb, getFirebaseAdmin, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { handleCors } from './_lib/http.js';
import { approveChild, askChildBack, cancelChildInvite, checkChildCode, createChildInvite, enterChildCode, removeChild } from './_lib/children.js';
import { dispatchPushToUsers } from './send-notification.js';

export default async (req, res) => {
    if (handleCors(req, res)) return;
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method Not Allowed' });
    }
    const { action, ...payload } = req.body || {};
    const db = getDb(), admin = getFirebaseAdmin();
    const push = (recipientUids, type, title, body, data = {}) =>
        dispatchPushToUsers({ db, messaging: admin.messaging(), recipientUids, type, title, body, data }).catch((err) => console.error('Child alert failed:', err));

    try {
        // A child's phone has no account until its parent has said yes
        if (action === 'enterCode') return res.status(200).json(await enterChildCode(db, payload));
        if (action === 'checkCode') return res.status(200).json(await checkChildCode(admin, db, payload));

        if (action === 'checkedIn') {
            const { uid } = await verifyFirebaseAuth(req, { allowChild: true });
            const child = (await db.collection('users').doc(uid).get()).data();
            if (child?.isChild && Date.now() - (child.lastUpdate || 0) < 60_000) {
                await push([child.parentUid], 'friend_checkin', `${child.displayName} checked in 🚩`, `${child.displayName} says they are at ${child.currentArea}.`, { url: '/?tab=map' });
            }
            return res.status(200).json({ ok: true });
        }

        const { uid } = await verifyFirebaseAuth(req);
        switch (action) {
            case 'createInvite': return res.status(200).json(await createChildInvite(db, uid, payload));
            case 'cancelInvite': await cancelChildInvite(db, uid, payload); break;
            case 'approve': return res.status(200).json(await approveChild(admin, db, uid, payload));
            case 'remove': await removeChild(admin, db, uid, payload); break;
            case 'comeBack': {
                const { area, from, childName } = await askChildBack(db, uid, payload);
                const sent = await push([payload.childUid], 'come_back', `${from} wants you to come back now`, area ? `${from} is at ${area}. Open the map to see where.` : `Open Herd Search and go and find ${from}.`, { url: '/kids' });
                return res.status(200).json({ area, childName, notified: (sent?.successCount || 0) > 0 });
            }
            default: return res.status(400).json({ error: `Unknown action: ${action}` });
        }
        return res.status(200).json({ ok: true });
    } catch (error) {
        if (!error.statusCode) console.error(`Child account action (${action}) error:`, error);
        return res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : 'Something went wrong. Please try again.' });
    }
};
