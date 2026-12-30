import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { FaBell, FaBellSlash, FaChevronDown, FaPaperPlane } from 'react-icons/fa';
import { db } from '../firebase';
import { apiPost } from '../utils/apiClient';
import { isNativeApp } from '../utils/platform';
import {
    getPushEnvironment,
    normalizeNotificationPrefs,
    registerAndSubscribePush,
    type NotificationPrefs,
} from '../utils/notifications';

interface NotificationSettingsCardProps {
    uid: string;
    notificationPrefs?: Partial<NotificationPrefs> | null;
    onFeedback?: (msg: string) => void;
}

const PREF_ROWS: Array<{
    key: keyof Omit<NotificationPrefs, 'enabled'>;
    label: string;
    description: string;
}> = [
    {
        key: 'friendCheckIns',
        label: 'Friend Check-Ins',
        description: 'When a squadmate checks in at a stage or area',
    },
    {
        key: 'squadVotes',
        label: 'Squad Votes',
        description: 'When a new vote starts or finishes',
    },
    {
        key: 'squadChat',
        label: 'Group Chat',
        description: 'New messages in your squad chat',
    },
    {
        key: 'friendRequests',
        label: 'Friend & Squad Requests',
        description: 'Incoming friend requests, squad invites & join requests',
    },
    {
        key: 'scheduleReminders',
        label: 'Upcoming Schedule',
        description: '15-minute heads-up before your saved acts start',
    },
];

const ToggleSwitch: React.FC<{
    checked: boolean;
    disabled?: boolean;
    label: string;
    onToggle: () => void;
}> = ({ checked, disabled, label, onToggle }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        style={{
            width: '48px',
            height: '28px',
            borderRadius: '999px',
            border: 'none',
            padding: '3px',
            background: checked ? 'var(--secondary)' : '#444',
            cursor: disabled ? 'not-allowed' : 'pointer',
            opacity: disabled ? 0.5 : 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: checked ? 'flex-end' : 'flex-start',
            transition: 'background 0.2s ease',
            flexShrink: 0,
        }}
    >
        <span
            style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                background: '#ffffff',
                boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
                display: 'block',
            }}
        />
    </button>
);

const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({
    uid,
    notificationPrefs,
    onFeedback,
}) => {
    const [busy, setBusy] = useState(false);
    const [showMore, setShowMore] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testStatus, setTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
    const prefs = normalizeNotificationPrefs(notificationPrefs);
    const env = getPushEnvironment();
    const isBrowserGranted = env.permission === 'granted';
    const isMasterOn = prefs.enabled && isBrowserGranted;

    const handleMasterToggle = async () => {
        if (busy) return;
        setBusy(true);
        setTestStatus(null);
        try {
            if (!isMasterOn) {
                const res = await registerAndSubscribePush(uid);
                if (!res.ok) {
                    onFeedback?.(res.reason || 'Could not enable notifications.');
                } else {
                    onFeedback?.('Notifications enabled!');
                }
            } else {
                await updateDoc(doc(db, 'users', uid), {
                    'notificationPrefs.enabled': false,
                });
                onFeedback?.('Notifications paused.');
            }
        } catch (err) {
            onFeedback?.(err instanceof Error ? err.message : 'Failed to update notification settings.');
        } finally {
            setBusy(false);
        }
    };

    const handleTypeToggle = async (key: keyof Omit<NotificationPrefs, 'enabled'>) => {
        if (busy) return;
        setBusy(true);
        try {
            const nextVal = !prefs[key];
            await updateDoc(doc(db, 'users', uid), {
                [`notificationPrefs.${key}`]: nextVal,
            });
        } catch (err) {
            onFeedback?.(err instanceof Error ? err.message : 'Failed to save preference.');
        } finally {
            setBusy(false);
        }
    };

    const handleSendTestNotification = async () => {
        if (testing || busy) return;
        setTesting(true);
        setTestStatus(null);
        try {
            // Ensure current device token is registered before sending test push
            const reg = await registerAndSubscribePush(uid);
            if (!reg.ok) {
                const msg = reg.reason || 'Enable notifications first to run a test.';
                setTestStatus({ ok: false, text: msg });
                onFeedback?.(msg);
                return;
            }

            // The phone apps do not put an alert in the tray while it is open, so leave time to go to the home screen
            if (isNativeApp) setTestStatus({ ok: true, text: 'Press your home button now. The test arrives in about 8 seconds.' });
            const res = await apiPost<{ success?: boolean; successCount?: number; failureCount?: number }>(
                '/api/send-notification',
                {
                    type: 'test',
                    wait: isNativeApp,
                    title: 'Herd Search Test 🔔',
                    body: 'Push notifications are working on this device!',
                    data: { url: '/?tab=profile' },
                }
            );

            if ((res.successCount || 0) > 0) {
                // Not as a banner, which would cover the alert itself
                setTestStatus({
                    ok: true,
                    text: isNativeApp
                        ? 'Test sent. If you stayed in the app it shows at the top of the screen. To see it in the tray, try again and go to your home screen.'
                        : 'Test sent. Nothing there? Check that this device allows notifications from your browser or Herd Search, and that Do Not Disturb is off.',
                });
            } else {
                const msg = 'No active push subscription responded. Try toggling Push Notifications off and back on.';
                setTestStatus({ ok: false, text: msg });
                onFeedback?.(msg);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to send test notification.';
            setTestStatus({ ok: false, text: msg });
            onFeedback?.(msg);
        } finally {
            setTesting(false);
        }
    };

    const statusBadge = (() => {
        if (env.requiresHomeScreenInstall) return { text: 'Add to Home Screen (iOS)', color: '#ffb74d' };
        if (env.permission === 'denied') return { text: isNativeApp ? 'Blocked in Settings' : 'Blocked in Browser', color: '#cf6679' };
        if (!env.isSupported) return { text: 'Unsupported Browser', color: '#b0b0b0' };
        if (isMasterOn) return { text: 'Active', color: '#03dac6' };
        return { text: 'Off', color: '#b0b0b0' };
    })();

    return (
        <div
            style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: '14px',
                padding: '1rem 1.15rem',
                marginBottom: '1rem',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                        style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '10px',
                            background: isMasterOn ? 'rgba(3,218,198,0.14)' : 'rgba(255,255,255,0.06)',
                            color: isMasterOn ? 'var(--secondary)' : 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        {isMasterOn ? <FaBell size={18} /> : <FaBellSlash size={18} />}
                    </div>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-main)' }}>
                                Push Notifications
                            </span>
                            <span
                                style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: statusBadge.color,
                                    background: 'rgba(255,255,255,0.06)',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                }}
                            >
                                {statusBadge.text}
                            </span>
                        </div>
                        <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {env.requiresHomeScreenInstall
                                ? 'Install to Home Screen via Safari Share menu to receive alerts.'
                                : env.permission === 'denied'
                                    ? isNativeApp ? "Allow notifications for Herd Search in your phone's settings." : 'Enable notifications in your device or browser site settings.'
                                    : 'Receive live squad, chat, and schedule alerts.'}
                        </p>
                    </div>
                </div>

                <ToggleSwitch
                    checked={isMasterOn}
                    disabled={busy || !env.isSupported || env.permission === 'denied'}
                    label="Toggle all push notifications"
                    onToggle={handleMasterToggle}
                />
            </div>

            {isMasterOn && (
                <button
                    type="button"
                    aria-expanded={showMore}
                    onClick={() => setShowMore(!showMore)}
                    style={{
                        width: '100%', minHeight: '44px', marginTop: '0.5rem', marginBottom: '-0.5rem', background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--secondary)', fontSize: '0.88rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    }}
                >
                    {showMore ? 'View Less' : 'View More'}
                    <FaChevronDown size={12} style={{ transform: showMore ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
                </button>
            )}

            {isMasterOn && showMore && (
                <div
                    style={{
                        marginTop: '0.75rem',
                        paddingTop: '0.85rem',
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem',
                    }}
                >
                    {PREF_ROWS.map((row) => (
                        <div
                            key={row.key}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                            }}
                        >
                            <div>
                                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)' }}>
                                    {row.label}
                                </div>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                    {row.description}
                                </div>
                            </div>
                            <ToggleSwitch
                                checked={prefs[row.key]}
                                disabled={busy}
                                label={`Toggle ${row.label} notifications`}
                                onToggle={() => handleTypeToggle(row.key)}
                            />
                        </div>
                    ))}

                    <div style={{ marginTop: '0.35rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)' }}>
                        <button
                            type="button"
                            disabled={testing || busy}
                            onClick={handleSendTestNotification}
                            className="btn btn-secondary w-full"
                            style={{
                                minHeight: '44px',
                                borderColor: 'rgba(3, 218, 198, 0.45)',
                                color: 'var(--secondary)',
                                fontWeight: 700,
                            }}
                        >
                            <FaPaperPlane size={13} />
                            {testing ? 'Sending Test...' : 'Send Test Notification'}
                        </button>

                        {testStatus && (
                            <p
                                role="status"
                                style={{
                                    margin: '0.6rem 0 0',
                                    fontSize: '0.8rem',
                                    textAlign: 'center',
                                    color: testStatus.ok ? 'var(--secondary)' : '#ffb4c1',
                                }}
                            >
                                {testStatus.text}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationSettingsCard;
