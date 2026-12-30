import Stripe from 'stripe';
import {
    PRICES,
    getDb,
    resolveSafeOrigin,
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

    const { tierId, successUrl, cancelUrl, sandboxMode } = req.body || {};

    if (!tierId || !PRICES[tierId]) {
        return res.status(400).json({ error: 'Invalid tierId' });
    }

    const priceInfo = PRICES[tierId];

    // Restrict dev test tier strictly to verified admins
    if (priceInfo.adminOnly && !authUser.isAdmin) {
        return res.status(403).json({ error: 'This plan is restricted to administrators' });
    }

    // Only verified admins can ever request Stripe sandbox mode
    const useSandbox = Boolean(sandboxMode && authUser.isAdmin);
    const apiKey = useSandbox ? process.env.STRIPE_SANDBOX_API : process.env.STRIPE_SECRET_KEY;

    if (!apiKey) {
        console.error('Stripe API Key missing for mode:', useSandbox ? 'Sandbox' : 'Production');
        return res.status(500).json({ error: 'Payment configuration error' });
    }

    const db = getDb();

    try {
        // Enforce global upgradesEnabled flag server-side for non-admins
        if (!authUser.isAdmin && tierId !== 'personalise_package') {
            const paymentsConfig = await db.collection('config').doc('payments').get();
            if (paymentsConfig.exists && paymentsConfig.data()?.upgradesEnabled === false) {
                return res.status(403).json({ error: 'Upgrades are currently paused.' });
            }
        }

        const userSnap = await db.collection('users').doc(authUser.uid).get();
        const userData = userSnap.exists ? userSnap.data() : {};

        // Prevent duplicate permanent purchase
        if (tierId === 'personalise_package' && userData?.unlockedPersonalisePackage) {
            return res.status(409).json({ error: 'Personalise Package is already unlocked on your account.' });
        }

        const safeOrigin = resolveSafeOrigin(successUrl || cancelUrl, req);
        const now = Date.now();

        // Create purchase record server-side so clients cannot forge receipts
        const purchaseRef = await db.collection('purchases').add({
            userId: authUser.uid,
            userEmail: (authUser.email || userData?.email || '').toLowerCase(),
            userName: userData?.displayName || authUser.name || 'Unknown',
            tier: tierId,
            actualTierId: tierId,
            amount: priceInfo.displayPrice,
            amountPence: priceInfo.amount,
            createdAt: now,
            updatedAt: now,
            status: 'started',
            sandboxMode: useSandbox,
        });

        const stripe = new Stripe(apiKey);
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            // Apple only forwards mail from senders it knows, so a hidden address would never get Stripe's receipt
            customer_email: authUser.email.endsWith('@privaterelay.appleid.com') ? undefined : authUser.email || undefined,
            line_items: [
                {
                    price_data: {
                        currency: 'gbp',
                        product_data: {
                            name: priceInfo.name,
                            description:
                                tierId === 'personalise_package'
                                    ? 'Permanent access to premium avatar customization features'
                                    : '30-day access to higher squad limits',
                        },
                        unit_amount: priceInfo.amount,
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            metadata: {
                userId: authUser.uid,
                tierId,
                purchaseId: purchaseRef.id,
            },
            success_url: `${safeOrigin}/?checkout_success=true&payment_intent={CHECKOUT_SESSION_ID}&purchase_id=${purchaseRef.id}&redirect_status=succeeded`,
            cancel_url: `${safeOrigin}/?checkout_cancel=true&purchase_id=${purchaseRef.id}&redirect_status=canceled`,
        });

        await Promise.all([
            purchaseRef.update({ stripeSessionId: session.id }),
            db.collection('users').doc(authUser.uid).update({ isPaymentPending: true }),
        ]);

        return res.status(200).json({
            url: session.url,
            sessionId: session.id,
            purchaseId: purchaseRef.id,
        });
    } catch (error) {
        console.error('Stripe checkout session error:', error);
        return res.status(500).json({ error: 'Failed to create checkout session' });
    }
};
