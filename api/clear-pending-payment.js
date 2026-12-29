import { getDb, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { handleCors } from './_lib/http.js';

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

    const { purchaseId } = req.body || {};
    const db = getDb();

    try {
        await db.collection('users').doc(authUser.uid).update({
            isPaymentPending: false,
        });

        if (purchaseId && typeof purchaseId === 'string') {
            const purchaseRef = db.collection('purchases').doc(purchaseId);
            const snap = await purchaseRef.get();
            if (snap.exists && snap.data()?.userId === authUser.uid && snap.data()?.status === 'started') {
                await purchaseRef.update({
                    status: 'failed',
                    updatedAt: Date.now(),
                });
            }
        }

        return res.status(200).json({ cleared: true });
    } catch (error) {
        console.error('Clear pending payment error:', error);
        return res.status(500).json({ error: 'Failed to clear pending payment' });
    }
};
