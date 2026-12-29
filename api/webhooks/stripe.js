import { buffer } from 'micro';
import Stripe from 'stripe';
import { applyPaidCheckoutSession, getDb } from '../_lib/firebaseAdmin.js';

export const config = {
    api: {
        bodyParser: false,
    },
};

export default async (req, res) => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).end('Method Not Allowed');
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secretKey || !webhookSecret) {
        console.error('Stripe webhook environment variables are not configured');
        return res.status(500).json({ error: 'Webhook configuration error' });
    }

    const stripe = new Stripe(secretKey);
    const sig = req.headers['stripe-signature'];

    let event;
    try {
        const buf = await buffer(req);
        event = stripe.webhooks.constructEvent(buf, sig, webhookSecret);
    } catch (err) {
        console.error(`Webhook signature verification failed: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    const db = getDb();

    try {
        if (
            event.type === 'checkout.session.completed' ||
            event.type === 'checkout.session.async_payment_succeeded'
        ) {
            const session = event.data.object;
            if (session.payment_status === 'paid') {
                await applyPaidCheckoutSession({ db, session });
                console.log(`Processed paid session ${session.id} for user ${session.metadata?.userId}`);
            }
        } else if (
            event.type === 'checkout.session.expired' ||
            event.type === 'checkout.session.async_payment_failed'
        ) {
            const session = event.data.object;
            const userId = session.metadata?.userId;
            const purchaseId = session.metadata?.purchaseId;
            const now = Date.now();

            if (userId) {
                await db.collection('users').doc(userId).update({ isPaymentPending: false }).catch(() => {});
            }
            if (purchaseId) {
                await db.collection('purchases').doc(purchaseId).update({
                    status: 'failed',
                    updatedAt: now,
                }).catch(() => {});
            }
        }
    } catch (error) {
        console.error('Error handling Stripe webhook event:', error);
        return res.status(500).json({ error: 'Webhook processing failed' });
    }

    return res.status(200).json({ received: true });
};
