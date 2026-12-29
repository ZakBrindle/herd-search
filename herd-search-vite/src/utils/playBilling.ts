import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import type { Tier } from '../contexts/AuthContext';
import { apiPost } from './apiClient';
import { isNativeApp } from './platform';

// Google requires digital items bought inside the Android app to use Google Play billing. The website uses Stripe.
// Must match PLAY_PRODUCTS in api/_lib/googlePlay.js and the products set up in Play Console.
export const PLAY_PRODUCT_IDS: Partial<Record<Tier | 'personalise_package', string>> = {
    basic: 'pass_basic_30d',
    standard: 'pass_standard_30d',
    premium: 'pass_premium_30d',
    festival: 'pass_festival_30d',
    personalise_package: 'personalise_package',
};

async function accountToken(uid: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Local prices by plan ID, exactly as Google will charge them. Plans Google does not offer are left out. */
export async function getPlayPrices(): Promise<Record<string, string>> {
    const { products } = await NativePurchases.getProducts({
        productIdentifiers: Object.values(PLAY_PRODUCT_IDS),
        productType: PURCHASE_TYPE.INAPP,
    });
    const prices: Record<string, string> = {};
    for (const [plan, id] of Object.entries(PLAY_PRODUCT_IDS)) {
        const product = products.find((p) => p.identifier === id);
        if (product) prices[plan] = product.priceString;
    }
    return prices;
}

type RedeemResult = { verified?: boolean; alreadyProcessed?: boolean; status?: string };

const redeem = (t: Transaction) =>
    apiPost<RedeemResult>('/api/verify-play-purchase', { productId: t.productIdentifier, purchaseToken: t.purchaseToken });

export type BuyResult = 'success' | 'pending' | 'cancelled';

/** The server checks the purchase with Google, grants it, then finishes it so the same pass can be bought again. */
export async function buyWithPlay(plan: Tier | 'personalise_package', uid: string): Promise<BuyResult> {
    const productIdentifier = PLAY_PRODUCT_IDS[plan];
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
        const code = String((err as { code?: string })?.code || '');
        if (code === 'USER_CANCELED') return 'cancelled';
        if (code === 'PURCHASE_PENDING') return 'pending';
        if (code === 'ITEM_ALREADY_OWNED') {
            // An earlier purchase was paid for but never finished, so finish that one instead of charging again
            if ((await syncPlayPurchases(uid)) > 0) return 'success';
        }
        console.error('Play purchase failed:', err);
        throw new Error('Google Play could not complete the purchase. Please try again.');
    }

    const result = await redeem(transaction);
    if (result.verified) return 'success';
    if (result.status === 'pending') return 'pending';
    throw new Error('This purchase was not completed.');
}

/** Picks up purchases that were paid for but not granted, such as when signal dropped. Returns how many are valid. */
export async function syncPlayPurchases(uid: string): Promise<number> {
    if (!isNativeApp) return 0;
    const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
        appAccountToken: await accountToken(uid),
    });
    let valid = 0;
    for (const purchase of purchases) {
        if (!purchase.purchaseToken) continue;
        try {
            if ((await redeem(purchase)).verified) valid += 1;
        } catch (err) {
            console.warn('Could not redeem Play purchase yet:', err);
        }
    }
    return valid;
}
