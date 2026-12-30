import { auth } from '../firebase';
import { isNativeApp, PUBLIC_ORIGIN } from './platform';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || (isNativeApp ? PUBLIC_ORIGIN : '')).replace(/\/$/, '');

export function apiUrl(path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${normalized}`;
}

/**
 * Authenticated JSON POST helper that attaches the current user's Firebase ID Token.
 */
export async function apiPost<T = Record<string, unknown>>(
    path: string,
    body: Record<string, unknown> = {}
): Promise<T> {
    const user = auth.currentUser;
    if (!user) {
        throw new Error('You must be signed in to perform this action.');
    }

    return post<T>(path, body, { Authorization: `Bearer ${await user.getIdToken()}` });
}

/** For someone signed in on the phone but not in this page yet, using the phone's own ID token. */
export const tokenPost = <T>(path: string, body: Record<string, unknown>, idToken: string): Promise<T> =>
    post<T>(path, body, { Authorization: `Bearer ${idToken}` });

/** For a child's phone, which has no account until its parent has said yes. */
export const publicPost = <T>(path: string, body: Record<string, unknown>): Promise<T> => post<T>(path, body);

async function post<T>(path: string, body: Record<string, unknown>, headers: Record<string, string> = {}): Promise<T> {
    const res = await fetch(apiUrl(path), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
    }
    return data as T;
}

/**
 * Fire-and-forget helper for push notifications (never throws to disrupt core UX).
 */
export async function sendPushNotification(payload: {
    type: 'friend_checkin' | 'squad_vote' | 'squad_chat' | 'friend_request' | 'squad_invite' | 'squad_request' | 'schedule_reminder';
    squadId?: string;
    recipientUids?: string[];
    title: string;
    body: string;
    data?: Record<string, string | number | boolean>;
}): Promise<void> {
    try {
        await apiPost('/api/send-notification', payload);
    } catch (err) {
        console.warn('Push notification dispatch skipped/failed:', err);
    }
}
