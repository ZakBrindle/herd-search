import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';

export const ANDROID_PACKAGE = 'com.herdsearch.app';

// Google Play product ID -> tier. Passes are consumed after each purchase so they can be bought again next year.
export const PLAY_PRODUCTS = {
    pass_basic_30d: { tierId: 'basic', consumable: true },
    pass_standard_30d: { tierId: 'standard', consumable: true },
    pass_premium_30d: { tierId: 'premium', consumable: true },
    pass_festival_30d: { tierId: 'festival', consumable: true },
    personalise_package: { tierId: 'personalise_package', consumable: false },
};

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

let auth;
async function callPlay(method, productId, token, action = '') {
    if (!auth) {
        const key = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
        if (!key) throw new Error('No service account configured for Google Play');
        auth = new GoogleAuth({
            credentials: JSON.parse(key),
            scopes: ['https://www.googleapis.com/auth/androidpublisher'],
        });
    }
    const url =
        `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${ANDROID_PACKAGE}` +
        `/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}${action}`;
    const { data } = await auth.request({ url, method });
    return data;
}

export const playApi = {
    getPurchase: (productId, token) => callPlay('GET', productId, token),
    consume: (productId, token) => callPlay('POST', productId, token, ':consume'),
    acknowledge: (productId, token) => callPlay('POST', productId, token, ':acknowledge'),
};
