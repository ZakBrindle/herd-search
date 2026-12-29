import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { db, getMessagingSafe } from '../firebase';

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
                    ? 'Notifications are blocked in your browser/device settings.'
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

    localStorage.setItem(LOCAL_TOKEN_KEY, token);
    await updateDoc(doc(db, 'users', uid), {
        fcmToken: token,
        fcmTokens: arrayUnion(token),
        'notificationPrefs.enabled': true,
    });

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
                localStorage.setItem(LOCAL_TOKEN_KEY, token);
                await updateDoc(doc(db, 'users', uid), {
                    fcmToken: token,
                    fcmTokens: arrayUnion(token),
                });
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
