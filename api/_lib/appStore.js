import { createHash, X509Certificate } from 'node:crypto';
import { Environment, SignedDataVerifier } from '@apple/app-store-server-library';

const BUNDLE_ID = 'com.herdsearch.app';

// SHA-256 fingerprint of "Apple Root CA - G3", as published at https://support.apple.com/149945
const APPLE_ROOT = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';

// App Store product ID -> tier. Must match PRODUCT_IDS in storeBilling.ts and the products in App Store Connect.
export const APPLE_PRODUCTS = {
    pass_basic_30d: 'basic',
    pass_standard_30d: 'standard',
    pass_premium_30d: 'premium',
    pass_festival_30d: 'festival',
    personalise_package: 'personalise_package',
};

/** Apple only lets an app stamp a purchase with a UUID, so the buyer's account ID is turned into one. */
export function accountUuid(uid) {
    const hex = createHash('sha256').update(uid).digest('hex');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-').toUpperCase();
}

const part = (jws, index) => JSON.parse(Buffer.from(jws.split('.')[index], 'base64url').toString());

/** Checks that Apple really signed this purchase for this app, and returns its details. Throws if not. */
export async function readTransaction(jws, trustedRoot = APPLE_ROOT) {
    const root = new X509Certificate(Buffer.from(part(jws, 0).x5c[2], 'base64'));
    if (createHash('sha256').update(root.raw).digest('hex') !== trustedRoot) throw new Error('Not signed by Apple');

    // TestFlight and App Review buy in the sandbox. Apple's library checks no signature for any other environment.
    const environment = part(jws, 1).environment;
    if (environment !== Environment.PRODUCTION && environment !== Environment.SANDBOX) throw new Error('Unknown environment');

    // The app's Apple ID (the last value) is only compared for other kinds of message, not for purchases
    const verifier = new SignedDataVerifier([root.raw], false, environment, BUNDLE_ID, 0);
    return verifier.verifyAndDecodeTransaction(jws);
}
