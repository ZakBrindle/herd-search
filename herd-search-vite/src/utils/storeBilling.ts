import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import type { Tier } from '../contexts/AuthContext';
import { apiPost } from './apiClient';
import { isIosApp, isNativeApp } from './platform';

// Google and Apple require digital items bought inside their apps to use their own billing. The website uses Stripe.
// Both shops use the same product IDs. They must match PLAY_PRODUCTS in api/_lib/googlePlay.js, APPLE_PRODUCTS in
// api/_lib/appStore.js, and the products set up in Play Console and App Store Connect.
const PRODUCT_IDS: Partial<Record<Tier | 'personalise_package', string>> = {
    basic: 'pass_basic_30d',
    standard: 'pass_standard_30d',
    premium: 'pass_premium_30d',
    festival: 'pass_festival_30d',
    personalise_package: 'personalise_package',
};

export const STORE_NAME = isIosApp ? 'the App Store' : 'Google Play';

/** Stamped on each purchase, so only the account that paid can use it. Apple only accepts a UUID (see accountUuid). */
async function accountToken(uid: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    if (!isIosApp) return hex;
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-').toUpperCase();
}

/** Local prices by plan ID, exactly as the shop will charge them. Plans it does not offer are left out. */
export async function getStorePrices(): Promise<Record<string, string>> {
    const { products } = await NativePurchases.getProducts({
        productIdentifiers: Object.values(PRODUCT_IDS),
        productType: PURCHASE_TYPE.INAPP,
    });
    const prices: Record<string, string> = {};
    for (const [plan, id] of Object.entries(PRODUCT_IDS)) {
        const product = products.find((p) => p.identifier === id);
        if (product) prices[plan] = product.priceString;
    }
    return prices;
}

type RedeemResult = { verified?: boolean; alreadyProcessed?: boolean; status?: string };

/** The server checks the purchase and grants it once. Then it is finished, so the same pass can be bought again. */
async function redeem(t: Transaction): Promise<RedeemResult> {
    if (!isIosApp) {
        return apiPost<RedeemResult>('/api/verify-play-purchase', { productId: t.productIdentifier, purchaseToken: t.purchaseToken });
    }
    const result = await apiPost<RedeemResult>('/api/verify-apple-purchase', { signedTransaction: t.jwsRepresentation });
    // If this fails, Apple offers the purchase again next time and the server sees that it was already granted
    await NativePurchases.finishTransaction({ transactionId: t.transactionId })
        .catch((err) => console.warn('Could not finish the purchase yet:', err));
    return result;
}

export type BuyResult = 'success' | 'pending' | 'cancelled';

export async function buyInApp(plan: Tier | 'personalise_package', uid: string): Promise<BuyResult> {
    const productIdentifier = PRODUCT_IDS[plan];
    if (!productIdentifier) throw new Error('This plan is not available in the app.');

    let transaction: Transaction;
    try {
        transaction = await NativePurchases.purchaseProduct({
            productIdentifier,
            productType: PURCHASE_TYPE.INAPP,
            appAccountToken: await accountToken(uid),
            autoAcknowledgePurchases: false,
        });
    } catch (err) {
        const { code, message } = err as { code?: string; message?: string };
        // Android gives a code, and iPhones only give a message
        if (code === 'USER_CANCELED' || message === 'User cancelled') return 'cancelled';
        if (code === 'PURCHASE_PENDING' || message === 'Transaction pending') return 'pending';
        if (code === 'ITEM_ALREADY_OWNED') {
            // An earlier purchase was paid for but never finished, so finish that one instead of charging again
            if ((await syncStorePurchases(uid)) > 0) return 'success';
        }
        console.error('Purchase failed:', err);
        throw new Error(`${isIosApp ? 'The App Store' : 'Google Play'} could not complete the purchase. Please try again.`);
    }

    const result = await redeem(transaction);
    if (result.verified) return 'success';
    if (result.status === 'pending') return 'pending';
    throw new Error('This purchase was not completed.');
}

async function purchasesToCheck(uid: string, restore: boolean): Promise<Transaction[]> {
    const appAccountToken = await accountToken(uid);
    if (isIosApp && !restore) return (await NativePurchases.getUnfinishedTransactions()).transactions;
    if (isIosApp) await NativePurchases.restorePurchases(); // may ask for their Apple password
    return (await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP, appAccountToken })).purchases;
}

/**
 * Picks up purchases that were paid for but not granted, such as when signal dropped. Returns how many are valid.
 * `restore` is for the Restore Purchase button: on an iPhone it also asks Apple for everything bought before.
 */
export async function syncStorePurchases(uid: string, restore = false): Promise<number> {
    if (!isNativeApp) return 0;
    let valid = 0;
    for (const purchase of await purchasesToCheck(uid, restore)) {
        if (!purchase.purchaseToken && !purchase.jwsRepresentation) continue;
        try {
            if ((await redeem(purchase)).verified) valid += 1;
        } catch (err) {
            console.warn('Could not redeem a purchase yet:', err);
        }
    }
    return valid;
}

/** iPhones report a purchase later when a parent has to approve it or the bank is slow. Returns a function that stops listening. */
export function listenForLatePurchases(uid: string): () => void {
    if (!isIosApp) return () => {};
    const handle = NativePurchases.addListener('transactionUpdated', () => {
        syncStorePurchases(uid).catch((err) => console.warn('Purchase sync failed:', err));
    });
    return () => { handle.then((h) => h.remove()).catch(() => {}); };
}
