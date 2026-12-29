import { PRICES, getDb, grantPurchase, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { handleCors } from './_lib/http.js';
import { PLAY_PRODUCTS, playApi, sha256 } from './_lib/googlePlay.js';

const PURCHASED = 0;
const PENDING = 2;

/** Checks a Google Play purchase with Google, grants it once, then finishes it. */
export async function redeemPlayPurchase({ db, play, uid, productId, purchaseToken }) {
    const product = PLAY_PRODUCTS[productId];
    const purchase = await play.getPurchase(productId, purchaseToken);

    if (purchase.purchaseState === PENDING) return { httpStatus: 200, verified: false, status: 'pending' };
    if (purchase.purchaseState !== PURCHASED) return { httpStatus: 200, verified: false, status: 'cancelled' };

    // The app stamps each purchase with the buyer's account, so a token cannot be redeemed by anyone else
    if (purchase.obfuscatedExternalAccountId !== sha256(uid)) {
        return { httpStatus: 403, error: 'This purchase was made by a different Herd Search account.' };
    }

    const tokenId = sha256(purchaseToken);
    const ledgerRef = db.collection('play_purchases').doc(tokenId);

    // A consumed pass that we never recorded cannot be ours to grant
    if (product.consumable && purchase.consumptionState === 1 && !(await ledgerRef.get()).exists) {
        return { httpStatus: 409, error: 'This purchase has already been used.' };
    }

    const price = PRICES[product.tierId];
    const result = await grantPurchase({
        db,
        userId: uid,
        tierId: product.tierId,
        ledgerRef,
        ledgerData: { productId, orderId: purchase.orderId || null, test: purchase.purchaseType === 0 },
        purchaseRef: db.collection('purchases').doc(`play_${tokenId}`),
        purchaseFields: { source: 'google_play', playOrderId: purchase.orderId || null },
        newPurchase: {
            amount: price.displayPrice,
            amountPence: price.amount,
            sandboxMode: purchase.purchaseType === 0,
        },
    });

    // Google refunds purchases that are not finished within 3 days. If this fails the app retries on next launch.
    try {
        if (product.consumable) {
            if (purchase.consumptionState !== 1) await play.consume(productId, purchaseToken);
        } else if (purchase.acknowledgementState !== 1) {
            await play.acknowledge(productId, purchaseToken);
        }
    } catch (error) {
        console.error('Could not finish Play purchase, will retry:', error.message);
        return { httpStatus: 200, ...result, finished: false };
    }
    return { httpStatus: 200, ...result, finished: true };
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

    const { productId, purchaseToken } = req.body || {};
    if (typeof productId !== 'string' || !Object.hasOwn(PLAY_PRODUCTS, productId)) {
        return res.status(400).json({ error: 'Unknown product' });
    }
    if (typeof purchaseToken !== 'string' || !purchaseToken || purchaseToken.length > 2000) {
        return res.status(400).json({ error: 'Missing purchase token' });
    }

    try {
        const { httpStatus, ...body } = await redeemPlayPurchase({
            db: getDb(),
            play: playApi,
            uid: authUser.uid,
            productId,
            purchaseToken,
        });
        return res.status(httpStatus).json(body);
    } catch (error) {
        console.error('Play purchase verification error:', error.message);
        return res.status(502).json({
            error: 'We could not confirm your purchase with Google yet. It is safe, and we will try again when you reopen the app.',
        });
    }
};
