import admin from 'firebase-admin';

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
    return !!(decoded.email && decoded.email.toLowerCase() === adminEmail && decoded.email_verified !== false);
}

/**
 * Verifies the Firebase ID token passed in Authorization: Bearer <token>.
 */
export async function verifyFirebaseAuth(req) {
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
    try {
        const decoded = await firebaseAdmin.auth().verifyIdToken(token);
        return {
            uid: decoded.uid,
            email: decoded.email || '',
            name: decoded.name || '',
            isAdmin: isAdminDecodedToken(decoded),
            decoded,
        };
    } catch {
        const err = new Error('Invalid or expired authentication token');
        err.statusCode = 401;
        throw err;
    }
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

/**
 * Idempotently grants a paid Stripe Checkout Session's entitlement inside a Firestore Transaction.
 */
export async function applyPaidCheckoutSession({ db, session, expectedUserId = null }) {
    if (!session || session.payment_status !== 'paid') {
        return { verified: false, status: session?.payment_status || 'unpaid' };
    }

    const userId = session.metadata?.userId;
    const tierId = session.metadata?.tierId;
    const purchaseId = session.metadata?.purchaseId;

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

    const sessionRef = db.collection('stripe_sessions').doc(session.id);
    const userRef = db.collection('users').doc(userId);
    const purchaseRef = purchaseId ? db.collection('purchases').doc(purchaseId) : null;

    const result = await db.runTransaction(async (tx) => {
        const existingSessionSnap = await tx.get(sessionRef);
        if (existingSessionSnap.exists) {
            return { verified: true, alreadyProcessed: true, tierId, status: 'completed' };
        }

        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) {
            const err = new Error('User document not found');
            err.statusCode = 404;
            throw err;
        }

        const now = Date.now();

        if (tierId === 'personalise_package') {
            tx.update(userRef, {
                unlockedPersonalisePackage: true,
                isPaymentPending: false,
            });
        } else {
            const finalTier = tierId === 'dev_tier_test' ? 'basic' : tierId;
            const userData = userSnap.data() || {};
            // If renewing the exact same active tier, stack remaining days cleanly; otherwise grant 30 days from now
            const baseTime =
                userData.tier === finalTier &&
                typeof userData.subscriptionExpiry === 'number' &&
                userData.subscriptionExpiry > now
                    ? userData.subscriptionExpiry
                    : now;
            const expiresAt = baseTime + THIRTY_DAYS_MS;

            tx.update(userRef, {
                tier: finalTier,
                subscriptionExpiry: expiresAt,
                subscriptionEndDate: new Date(expiresAt).toISOString(),
                tier_level: finalTier,
                tier_expires_at: expiresAt,
                isPaymentPending: false,
            });
        }

        if (purchaseRef) {
            const purchaseSnap = await tx.get(purchaseRef);
            if (purchaseSnap.exists) {
                tx.update(purchaseRef, {
                    status: 'completed',
                    stripeSessionId: session.id,
                    updatedAt: now,
                    completedAt: now,
                });
            }
        }

        tx.set(sessionRef, {
            userId,
            tierId,
            purchaseId: purchaseId || null,
            amountTotal: session.amount_total ?? null,
            currency: session.currency ?? 'gbp',
            livemode: Boolean(session.livemode),
            redeemedAt: now,
        });

        return { verified: true, alreadyProcessed: false, tierId, status: 'completed' };
    });

    return result;
}
