import { useEffect, useState } from 'react';
import { FaBell } from 'react-icons/fa';
import { normalizeNotificationPrefs, readPushEnvironment, registerAndSubscribePush, type NotificationPrefs, type PushEnvironment } from '../utils/notifications';

interface Props {
    uid: string;
    prefs?: Partial<NotificationPrefs> | null;
    onMessage: (text: string) => void;
    /** iPhones must add the website to the Home Screen first, which the full window explains */
    onNeedsInstall: () => void;
}

/** Shown above the map while this phone cannot receive notifications. Hidden for people who switched them off in Profile. */
export default function NotificationBanner({ uid, prefs, onMessage, onNeedsInstall }: Props) {
    const [push, setPush] = useState<PushEnvironment | null>(null); // unknown until the phone has answered
    const [busy, setBusy] = useState(false);

    // Permission can change in the phone's settings or in the pop-up window
    useEffect(() => {
        const refresh = () => { readPushEnvironment().then(setPush); };
        refresh();
        const timer = setInterval(refresh, 5000);
        window.addEventListener('focus', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            clearInterval(timer);
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, []);

    if (!push) return null;
    const off = push.requiresHomeScreenInstall || (push.isSupported && push.permission !== 'granted');
    if (!off || !normalizeNotificationPrefs(prefs).enabled) return null;

    const turnOn = async () => {
        if (push.requiresHomeScreenInstall) return onNeedsInstall();
        setBusy(true);
        const result = await registerAndSubscribePush(uid).catch(() => ({ ok: false, reason: undefined }));
        setBusy(false);
        setPush(await readPushEnvironment());
        onMessage(result.ok ? 'Notifications are on. You can choose which ones you get in Profile.' : result.reason || 'Notifications could not be turned on. Try again.');
    };

    return (
        <button type="button" className="notification-banner" onClick={turnOn} disabled={busy}>
            <FaBell aria-hidden="true" />
            <span>Notifications are off, so your squad can't reach you.</span>
            <b>{busy ? 'Wait...' : 'Turn on'}</b>
        </button>
    );
}
