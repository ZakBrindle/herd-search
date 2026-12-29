import { getDb, nextExpiry, tierFields, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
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

    const db = getDb();

    try {
        // Query completed purchases by UID first, then fallback to verified email
        const byUidSnap = await db
            .collection('purchases')
            .where('userId', '==', authUser.uid)
            .where('status', '==', 'completed')
            .get();

        let docs = byUidSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        // Only a verified address proves the purchases are theirs (email sign-ups start unverified)
        if (docs.length === 0 && authUser.email && authUser.emailVerified) {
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

        // 2. Replay squad passes oldest first, so back-to-back renewals keep all the days that were paid for
        const passes = docs
            .filter((p) => p.tier && p.tier !== 'personalise_package' && p.actualTierId !== 'personalise_package')
            .map((p) => ({
                tier: p.tier === 'dev_tier_test' ? 'basic' : p.tier,
                paidAt: p.completedAt || p.createdAt || 0,
            }))
            .sort((x, y) => x.paidAt - y.paidAt);

        let earned = null;
        for (const pass of passes) {
            earned = {
                tier: pass.tier,
                expiry: nextExpiry({
                    currentTier: earned?.tier,
                    currentExpiry: earned?.expiry,
                    tier: pass.tier,
                    from: pass.paidAt,
                }),
            };
        }

        if (earned && earned.expiry > now) {
            const current = (await db.collection('users').doc(authUser.uid).get()).data() || {};
            const hasLongerAccess =
                current.tier && current.tier !== 'free' && (current.subscriptionExpiry || 0) >= earned.expiry;
            // Restoring must never shorten access the user already has
            if (!hasLongerAccess) {
                Object.assign(updates, tierFields(earned.tier, earned.expiry));
            }
            restoredTier = hasLongerAccess ? current.tier : earned.tier;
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
