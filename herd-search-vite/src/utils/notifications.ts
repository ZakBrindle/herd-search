import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { getToken, onMessage } from 'firebase/messaging';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import { db, getMessagingSafe } from '../firebase';
import { isIosApp, isNativeApp } from './platform';

// Phones report their permission asynchronously, so the last known answer is kept for getPushEnvironment()
let nativePermission: NotificationPermission = 'default';
const toWebPermission = (receive: string): NotificationPermission =>
    receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'default';

if (isNativeApp) {
    FirebaseMessaging.checkPermissions()
        .then(({ receive }) => { nativePermission = toWebPermission(receive); })
        .catch(() => {});
    FirebaseMessaging.addListener('notificationActionPerformed', ({ notification }) => {
        const url = (notification.data as { url?: string } | undefined)?.url;
        if (url && /^\/(?![/\\])/.test(url)) window.location.assign(url);
    }).catch(() => {});
}

/** Gets this phone's token. Android also needs a channel, whose ID matches the one the server sends to. */
async function getNativeToken(): Promise<string> {
    if (!isIosApp) await FirebaseMessaging.createChannel({ id: 'herd_search_alerts', name: 'Squad and friend alerts', importance: 4 });
    return (await FirebaseMessaging.getToken()).token;
}

export interface NotificationPrefs {
    enabled: boolean;
    friendCheckIns: boolean;
    squadVotes: boolean;
    squadChat: boolean;
    friendRequests: boolean;
    scheduleReminders: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
    enabled: true,
    friendCheckIns: true,
    squadVotes: true,
    squadChat: true,
    friendRequests: true,
    scheduleReminders: true,
};

export function normalizeNotificationPrefs(raw?: Partial<NotificationPrefs> | null): NotificationPrefs {
    return {
        enabled: raw?.enabled !== false,
        friendCheckIns: raw?.friendCheckIns !== false,
        squadVotes: raw?.squadVotes !== false,
        squadChat: raw?.squadChat !== false,
        friendRequests: raw?.friendRequests !== false,
        scheduleReminders: raw?.scheduleReminders !== false,
    };
}

export interface PushEnvironment {
    isIOS: boolean;
    isStandalone: boolean;
    requiresHomeScreenInstall: boolean;
    isSupported: boolean;
    permission: NotificationPermission | 'unsupported';
}

/** Asks the phone again first, because the permission can be changed in the phone's settings while the app is open. */
export async function readPushEnvironment(): Promise<PushEnvironment> {
    if (isNativeApp) {
        await FirebaseMessaging.checkPermissions()
            .then(({ receive }) => { nativePermission = toWebPermission(receive); })
            .catch(() => {});
    }
    return getPushEnvironment();
}

export function getPushEnvironment(): PushEnvironment {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
        return {
            isIOS: false,
            isStandalone: false,
            requiresHomeScreenInstall: false,
            isSupported: false,
            permission: 'unsupported',
        };
    }

    if (isNativeApp) {
        return { isIOS: false, isStandalone: true, requiresHomeScreenInstall: false, isSupported: true, permission: nativePermission };
    }

    const ua = navigator.userAgent || '';
    const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    const isStandalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

    const hasApis = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
    const requiresHomeScreenInstall = isIOS && !isStandalone;

    return {
        isIOS,
        isStandalone,
        requiresHomeScreenInstall,
        isSupported: hasApis && !requiresHomeScreenInstall,
        permission: 'Notification' in window ? Notification.permission : 'unsupported',
    };
}

const LOCAL_TOKEN_KEY = 'herd_search_fcm_token';

async function getReadyMessagingServiceWorker(): Promise<ServiceWorkerRegistration> {
    const existing = await navigator.serviceWorker.getRegistration('/firebase-messaging-sw.js');
    if (existing) {
        await navigator.serviceWorker.ready;
        return existing;
    }
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    return reg;
}

async function saveToken(uid: string, token: string, enable: boolean): Promise<void> {
    localStorage.setItem(LOCAL_TOKEN_KEY, token);
    await updateDoc(doc(db, 'users', uid), {
        fcmToken: token,
        fcmTokens: arrayUnion(token),
        ...(enable ? { 'notificationPrefs.enabled': true } : {}),
    });
}

export async function registerAndSubscribePush(uid: string): Promise<{
    ok: boolean;
    permission: NotificationPermission | 'unsupported';
    reason?: string;
}> {
    const env = getPushEnvironment();
    if (env.requiresHomeScreenInstall) {
        return {
            ok: false,
            permission: 'unsupported',
            reason: 'On iPhone/iPad, tap Share → Add to Home Screen first, then open Herd Search from your Home Screen.',
        };
    }

    if (!env.isSupported) {
        return {
            ok: false,
            permission: 'unsupported',
            reason: 'Push notifications are not supported in this browser.',
        };
    }

    if (isNativeApp) {
        nativePermission = toWebPermission((await FirebaseMessaging.requestPermissions()).receive);
        if (nativePermission !== 'granted') {
            return { ok: false, permission: nativePermission, reason: `Notifications are off. You can allow them in ${isIosApp ? 'Settings > Notifications' : 'Android Settings > Apps'} > Herd Search.` };
        }
        await saveToken(uid, await getNativeToken(), true);
        return { ok: true, permission: 'granted' };
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!vapidKey) {
        return {
            ok: false,
            permission: Notification.permission,
            reason: 'Web Push certificate key (VITE_FIREBASE_VAPID_KEY) is not configured yet.',
        };
    }

    // Must be invoked directly inside a user tap/click handler on iOS Safari!
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        return {
            ok: false,
            permission,
            reason:
                permission === 'denied'
                    ? 'Notifications are blocked for Herd Search. Open the settings for this website in your browser, allow notifications, then try again.'
                    : 'Notification permission was dismissed.',
        };
    }

    const messaging = await getMessagingSafe();
    if (!messaging) {
        return {
            ok: false,
            permission,
            reason: 'Messaging service is unavailable in this browser.',
        };
    }

    const swRegistration = await getReadyMessagingServiceWorker();
    const token = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: swRegistration,
    });

    if (!token) {
        return {
            ok: false,
            permission,
            reason: 'Could not generate a push token. Please try again.',
        };
    }

    await saveToken(uid, token, true);

    return { ok: true, permission: 'granted' };
}

/**
 * Silently refreshes the FCM token on app start if permission is already granted
 * and the user has notifications enabled. Never prompts automatically.
 */
export async function syncExistingPushToken(uid: string, prefs?: Partial<NotificationPrefs> | null): Promise<void> {
    const normalized = normalizeNotificationPrefs(prefs);
    if (!normalized.enabled) return;

    const env = getPushEnvironment();
    if (!env.isSupported || env.permission !== 'granted') return;

    if (isNativeApp) {
        try {
            const token = await getNativeToken();
            if (localStorage.getItem(LOCAL_TOKEN_KEY) !== token) await saveToken(uid, token, false);
        } catch (err) {
            console.warn('Silent push token sync failed:', err);
        }
        return;
    }

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!vapidKey) return;

    try {
        const messaging = await getMessagingSafe();
        if (!messaging) return;
        const swRegistration = await getReadyMessagingServiceWorker();
        const token = await getToken(messaging, {
            vapidKey,
            serviceWorkerRegistration: swRegistration,
        });
        if (token) {
            const prev = localStorage.getItem(LOCAL_TOKEN_KEY);
            if (prev !== token) {
                await saveToken(uid, token, false);
            }
        }
    } catch (err) {
        console.warn('Silent push token sync failed:', err);
    }
}

export async function unregisterDevicePushToken(uid: string): Promise<void> {
    const token = localStorage.getItem(LOCAL_TOKEN_KEY);
    if (!token) return;
    localStorage.removeItem(LOCAL_TOKEN_KEY);
    try {
        await updateDoc(doc(db, 'users', uid), {
            fcmTokens: arrayRemove(token),
        });
    } catch {
        // Ignore if user already signed out or doc deleted
    }
}

/** Shown by the phone itself even with the app open. Anything else becomes a message inside the app. */
const ALWAYS_IN_TRAY = new Set(['test', 'come_back']);

/**
 * Alerts that arrive while the app is open. Phones leave showing those to the app, so without this they are lost.
 * Returns a function that stops listening.
 */
export function listenForAlertsWhileOpen(show: (text: string) => void): () => void {
    let stopped = false;
    let stop: (() => void) | undefined;
    const banner = (title?: string, body?: string) => { if (title || body) show([title, body].filter(Boolean).join(': ')); };
    const keep = (remove: () => void) => { if (stopped) remove(); else stop = remove; };

    if (isNativeApp) {
        FirebaseMessaging.addListener('notificationReceived', ({ notification }) => banner(notification.title, notification.body))
            .then((handle) => keep(() => { handle.remove(); }))
            .catch(console.error);
    } else {
        getMessagingSafe().then((messaging) => {
            if (!messaging) return;
            keep(onMessage(messaging, async ({ notification, data }) => {
                const title = notification?.title || data?.title, body = notification?.body || data?.body;
                const type = data?.type || 'general';
                if (title && ALWAYS_IN_TRAY.has(type) && Notification.permission === 'granted') {
                    try {
                        const worker = await getReadyMessagingServiceWorker();
                        await worker.showNotification(title, { body, icon: '/logo-main.png', badge: '/logo-main.png', tag: type, data: { url: data?.url || '/' } });
                        return;
                    } catch (err) { console.warn('Could not show the alert in the tray:', err); }
                }
                banner(title, body);
            }));
        }).catch(console.error);
    }
    return () => { stopped = true; stop?.(); };
}
