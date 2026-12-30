import admin from 'firebase-admin';
import { endPlanIfOver } from './plans.js';

export const ADMIN_UIDS = [
    'bUNLX0K2L7b4pROkz4LR2JUXsjn2',
    'z8VvRjk1rmWHKT6nNFCu5eWU12C3',
];

export const PRICES = {
    basic: { amount: 299, name: 'Just the 2 of us (Tier 1)', displayPrice: '£2.99', limit: 1 },
    standard: { amount: 499, name: 'Squad of 4 (Tier 2)', displayPrice: '£4.99', limit: 3 },
    premium: { amount: 999, name: 'Full Squad (Tier 3)', displayPrice: '£9.99', limit: 8 },
    festival: { amount: 1599, name: 'Festival Group (Tier 4)', displayPrice: '£15.99', limit: 20 },
    personalise_package: { amount: 399, name: 'Personalise Package', displayPrice: '£3.99', limit: 0 },
    dev_tier_test: { amount: 50, name: 'Dev Test Tier (50p)', displayPrice: '£0.50', limit: 1, adminOnly: true },
};

export const TIER_LIMITS = {
    free: 0,
    basic: 1,
    standard: 3,
    premium: 8,
    festival: 20,
    dev_tier_test: 1,
};

export function isActiveSub(userData) {
    if (!userData) return false;
    if (userData.isDev) return true;
    const tier = userData.tier || 'free';
    if (tier === 'free' || tier === 'personalise_package') return false;
    return typeof userData.subscriptionExpiry === 'number' && userData.subscriptionExpiry > Date.now();
}

export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function getFirebaseAdmin() {
    if (!admin.apps.length) {
        if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount),
            });
        } else {
            admin.initializeApp();
        }
    }
    return admin;
}

export function getDb() {
    return getFirebaseAdmin().firestore();
}

export function isAdminDecodedToken(decoded) {
    if (!decoded) return false;
    if (ADMIN_UIDS.includes(decoded.uid)) return true;
    const adminEmail = (process.env.ADMIN_EMAIL || 'z4kbrindle@gmail.com').toLowerCase();
    return !!(decoded.email && decoded.email.toLowerCase() === adminEmail && decoded.email_verified === true);
}

/**
 * Verifies the Firebase ID token passed in Authorization: Bearer <token>.
 * Child accounts are refused everywhere unless an endpoint says it is for them.
 */
export async function verifyFirebaseAuth(req, { allowChild = false } = {}) {
    const authHeader = req.headers.authorization || req.headers.Authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        const err = new Error('Missing or invalid Authorization header');
        err.statusCode = 401;
        throw err;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
        const err = new Error('Empty bearer token');
        err.statusCode = 401;
        throw err;
    }
    const firebaseAdmin = getFirebaseAdmin();
    let decoded;
    try {
        decoded = await firebaseAdmin.auth().verifyIdToken(token);
    } catch {
        const err = new Error('Invalid or expired authentication token');
        err.statusCode = 401;
        throw err;
    }
    if (decoded.child === true && !allowChild) {
        const err = new Error('A child account cannot do this. Ask your grown-up.');
        err.statusCode = 403;
        throw err;
    }
    return {
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: decoded.email_verified === true,
        name: decoded.name || '',
        isAdmin: isAdminDecodedToken(decoded),
        decoded,
    };
}

/**
 * Validates that a client-provided redirect base URL matches an allowed origin.
 * Prevents Open Redirect attacks via successUrl / cancelUrl.
 */
export function resolveSafeOrigin(candidateUrl, req) {
    const fallbackProto = req.headers['x-forwarded-proto'] || 'https';
    const fallbackHost = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:5173';
    const fallbackOrigin = `${fallbackProto}://${fallbackHost}`;

    if (!candidateUrl || typeof candidateUrl !== 'string') {
        return fallbackOrigin;
    }

    try {
        const parsed = new URL(candidateUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return fallbackOrigin;
        }

        const allowedHosts = new Set([
            String(fallbackHost).toLowerCase(),
            'localhost:5173',
            'localhost:3000',
            '127.0.0.1:5173',
        ]);

        if (process.env.APP_URL) {
            try {
                allowedHosts.add(new URL(process.env.APP_URL).host.toLowerCase());
            } catch {
                // ignore malformed env
            }
        }

        const hostLower = parsed.host.toLowerCase();
        const isAllowedVercelPreview = hostLower.endsWith('.vercel.app') && hostLower.includes('herd');
        if (allowedHosts.has(hostLower) || isAllowedVercelPreview) {
            return parsed.origin;
        }
    } catch {
        // invalid URL
    }

    return fallbackOrigin;
}

/** A pass renews from its current expiry when the same tier is still active, otherwise from the purchase time. */
export function nextExpiry({ currentTier, currentExpiry, tier, from }) {
    const stillActive = currentTier === tier && typeof currentExpiry === 'number' && currentExpiry > from;
    return (stillActive ? currentExpiry : from) + THIRTY_DAYS_MS;
}

export function tierFields(tier, expiresAt) {
    return {
        tier,
        tier_level: tier,
        subscriptionExpiry: expiresAt,
        tier_expires_at: expiresAt,
        subscriptionEndDate: new Date(expiresAt).toISOString(),
    };
}

/**
 * Grants one paid purchase exactly once. `ledgerRef` identifies the payment (Stripe session or Play token).
 * Firestore transactions reject any read made after a write, so every read happens first.
 */
export async function grantPurchase({ db, ledgerRef, ledgerData, userId, tierId, purchaseRef, purchaseFields, newPurchase }) {
    const userRef = db.collection('users').doc(userId);
    // A new plan after the old one ran out starts with an empty squad, even if the timed job has not been round yet
    if (tierId !== 'personalise_package') {
        await endPlanIfOver(getFirebaseAdmin(), db, userId).catch((err) => console.error('Could not end the old plan:', err));
    }

    return db.runTransaction(async (tx) => {
        const ledgerSnap = await tx.get(ledgerRef);
        const userSnap = await tx.get(userRef);
        const purchaseSnap = purchaseRef ? await tx.get(purchaseRef) : null;

        if (ledgerSnap.exists) {
            return { verified: true, alreadyProcessed: true, tierId, status: 'completed' };
        }
        if (!userSnap.exists) {
            const err = new Error('User document not found');
            err.statusCode = 404;
            throw err;
        }

        const now = Date.now();
        const userData = userSnap.data() || {};

        if (tierId === 'personalise_package') {
            tx.update(userRef, { unlockedPersonalisePackage: true, isPaymentPending: false });
        } else {
            const tier = tierId === 'dev_tier_test' ? 'basic' : tierId;
            const expiresAt = nextExpiry({
                currentTier: userData.tier,
                currentExpiry: userData.subscriptionExpiry,
                tier,
                from: now,
            });
            tx.update(userRef, { ...tierFields(tier, expiresAt), isPaymentPending: false });
        }

        const completed = { ...purchaseFields, status: 'completed', updatedAt: now, completedAt: now };
        if (purchaseSnap?.exists) {
            tx.update(purchaseRef, completed);
        } else if (purchaseRef && newPurchase) {
            tx.set(purchaseRef, {
                ...newPurchase,
                userId,
                userEmail: (userData.email || '').toLowerCase(),
                userName: userData.displayName || 'Unknown',
                tier: tierId,
                actualTierId: tierId,
                createdAt: now,
                ...completed,
            });
        }

        tx.set(ledgerRef, { ...ledgerData, userId, tierId, redeemedAt: now });

        return { verified: true, alreadyProcessed: false, tierId, status: 'completed' };
    });
}

/** Grants a paid Stripe Checkout Session. */
export async function applyPaidCheckoutSession({ db, session, expectedUserId = null }) {
    if (!session || session.payment_status !== 'paid') {
        return { verified: false, status: session?.payment_status || 'unpaid' };
    }

    const { userId, tierId, purchaseId } = session.metadata || {};

    if (!userId || !tierId || !PRICES[tierId]) {
        const err = new Error('Invalid checkout session metadata');
        err.statusCode = 400;
        throw err;
    }

    if (expectedUserId && userId !== expectedUserId) {
        const err = new Error('Session does not belong to the authenticated user');
        err.statusCode = 403;
        throw err;
    }

    return grantPurchase({
        db,
        userId,
        tierId,
        ledgerRef: db.collection('stripe_sessions').doc(session.id),
        ledgerData: {
            purchaseId: purchaseId || null,
            amountTotal: session.amount_total ?? null,
            currency: session.currency ?? 'gbp',
            livemode: Boolean(session.livemode),
        },
        purchaseRef: purchaseId ? db.collection('purchases').doc(purchaseId) : null,
        purchaseFields: { stripeSessionId: session.id },
    });
}
