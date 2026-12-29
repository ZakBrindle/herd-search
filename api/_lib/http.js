// The Android app serves its pages from https://localhost, so its API calls are cross-origin.
// Requests are authorised by bearer token (never cookies), so allowing these origins grants nothing by itself.
const NATIVE_APP_ORIGINS = new Set(['https://localhost', 'capacitor://localhost']);

/** Adds CORS headers for the native app. Returns true when the request was a preflight and is finished. */
export function handleCors(req, res) {
    const origin = req.headers.origin;
    if (origin && NATIVE_APP_ORIGINS.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') {
        res.status(204).end();
        return true;
    }
    return false;
}
