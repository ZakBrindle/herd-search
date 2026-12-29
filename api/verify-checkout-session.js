import Stripe from 'stripe';
import {
    applyPaidCheckoutSession,
    getDb,
    verifyFirebaseAuth,
} from './_lib/firebaseAdmin.js';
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

    const { sessionId, sandboxMode } = req.body || {};

    if (!sessionId || typeof sessionId !== 'string') {
        return res.status(400).json({ error: 'Missing sessionId' });
    }

    // Only verified admins can verify against Stripe sandbox key
    const useSandbox = Boolean(sandboxMode && authUser.isAdmin);
    const apiKey = useSandbox ? process.env.STRIPE_SANDBOX_API : process.env.STRIPE_SECRET_KEY;

    if (!apiKey) {
        console.error('Stripe API Key missing for mode:', useSandbox ? 'Sandbox' : 'Production');
        return res.status(500).json({ error: 'Configuration Error' });
    }

    const stripe = new Stripe(apiKey);
    const db = getDb();

    try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        // Verify ownership BEFORE granting anything
        if (session.metadata?.userId !== authUser.uid && !authUser.isAdmin) {
            return res.status(403).json({ error: 'Checkout session does not belong to this account' });
        }

        if (session.payment_status === 'paid') {
            const result = await applyPaidCheckoutSession({
                db,
                session,
                expectedUserId: authUser.isAdmin ? session.metadata?.userId : authUser.uid,
            });
            return res.status(200).json(result);
        }

        // If session expired or failed, clear pending state so user is never stuck
        if (session.status === 'expired') {
            await db.collection('users').doc(session.metadata.userId).update({ isPaymentPending: false });
            const targetPurchaseId = session.metadata?.purchaseId;
            if (targetPurchaseId) {
                await db.collection('purchases').doc(targetPurchaseId).update({
                    status: 'failed',
                    updatedAt: Date.now(),
                }).catch(() => {});
            }
        }

        return res.status(200).json({
            verified: false,
            status: session.payment_status || session.status,
        });
    } catch (error) {
        console.error('Verification error:', error);
        return res.status(error.statusCode || 500).json({ error: error.message || 'Internal Server Error' });
    }
};
