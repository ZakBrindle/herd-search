import { PRICES, getDb, grantPurchase, verifyFirebaseAuth } from './_lib/firebaseAdmin.js';
import { handleCors } from './_lib/http.js';
import { APPLE_PRODUCTS, accountUuid, readTransaction } from './_lib/appStore.js';

/** Grants an App Store purchase once. `purchase` must already have been checked by readTransaction. */
export async function redeemApplePurchase({ db, uid, purchase }) {
    const { transactionId, productId, appAccountToken, revocationDate, environment } = purchase;
    if (!transactionId || !Object.hasOwn(APPLE_PRODUCTS, productId)) return { httpStatus: 400, error: 'Unknown product' };
    if (revocationDate) return { httpStatus: 200, verified: false, status: 'refunded' };

    // The app stamps each purchase with the buyer's account, so it cannot be redeemed by anyone else
    if (appAccountToken?.toUpperCase() !== accountUuid(uid)) {
        return { httpStatus: 403, error: 'This purchase was made by a different Herd Search account.' };
    }

    const tierId = APPLE_PRODUCTS[productId];
    const price = PRICES[tierId];
    const sandbox = environment !== 'Production';
    const result = await grantPurchase({
        db,
        userId: uid,
        tierId,
        ledgerRef: db.collection('apple_purchases').doc(transactionId),
        ledgerData: { productId, test: sandbox },
        purchaseRef: db.collection('purchases').doc(`apple_${transactionId}`),
        purchaseFields: { source: 'app_store', appleTransactionId: transactionId },
        newPurchase: { amount: price.displayPrice, amountPence: price.amount, sandboxMode: sandbox },
    });
    return { httpStatus: 200, ...result };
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

    const { signedTransaction } = req.body || {};
    if (typeof signedTransaction !== 'string' || !signedTransaction || signedTransaction.length > 20000) {
        return res.status(400).json({ error: 'Missing purchase' });
    }

    let purchase;
    try {
        purchase = await readTransaction(signedTransaction);
    } catch (error) {
        console.error('App Store purchase refused:', error.message, error.status ?? '');
        return res.status(400).json({ error: 'We could not confirm this purchase with Apple. Please contact support.' });
    }

    try {
        const { httpStatus, ...body } = await redeemApplePurchase({ db: getDb(), uid: authUser.uid, purchase });
        return res.status(httpStatus).json(body);
    } catch (error) {
        console.error('App Store purchase error:', error.message);
        return res.status(500).json({
            error: 'We could not add your purchase yet. It is safe, and we will try again when you reopen the app.',
        });
    }
};
