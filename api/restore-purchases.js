import { THIRTY_DAYS_MS, getDb, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';

export default async (req, res) => {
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

    const db = getDb();

    try {
        // Query completed purchases by UID first, then fallback to verified email
        const byUidSnap = await db
            .collection('purchases')
            .where('userId', '==', authUser.uid)
            .where('status', '==', 'completed')
            .get();

        let docs = byUidSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        if (docs.length === 0 && authUser.email) {
            const byEmailSnap = await db
                .collection('purchases')
                .where('userEmail', '==', authUser.email.toLowerCase())
                .where('status', '==', 'completed')
                .get();
            docs = byEmailSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        }

        const now = Date.now();
        const updates = { isPaymentPending: false };
        let restoredPersonalise = false;
        let restoredTier = null;

        // 1. Check permanent personalise package purchases separately
        const hasPersonalise = docs.some(
            (p) => p.tier === 'personalise_package' || p.actualTierId === 'personalise_package'
        );
        if (hasPersonalise) {
            updates.unlockedPersonalisePackage = true;
            restoredPersonalise = true;
        }

        // 2. Check most recent squad tier purchase (strictly excluding personalise_package)
        const tierPurchases = docs
            .filter((p) => p.tier && p.tier !== 'personalise_package' && p.actualTierId !== 'personalise_package')
            .sort((a, b) => (b.completedAt || b.createdAt || 0) - (a.completedAt || a.createdAt || 0));

        if (tierPurchases.length > 0) {
            const latest = tierPurchases[0];
            const purchaseTs = latest.completedAt || latest.createdAt || 0;
            const expiry = purchaseTs + THIRTY_DAYS_MS;

            if (expiry > now) {
                const finalTier = latest.tier === 'dev_tier_test' ? 'basic' : latest.tier;
                updates.tier = finalTier;
                updates.tier_level = finalTier;
                updates.subscriptionExpiry = expiry;
                updates.tier_expires_at = expiry;
                updates.subscriptionEndDate = new Date(expiry).toISOString();
                restoredTier = finalTier;
            }
        }

        await db.collection('users').doc(authUser.uid).update(updates);

        if (!restoredPersonalise && !restoredTier) {
            return res.status(200).json({
                restored: false,
                message: 'No active completed purchases found for your account.',
            });
        }

        return res.status(200).json({
            restored: true,
            restoredTier,
            restoredPersonalise,
        });
    } catch (error) {
        console.error('Restore purchases error:', error);
        return res.status(500).json({ error: 'Failed to restore purchases' });
    }
};
