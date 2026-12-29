import React, { useEffect, useState } from 'react';
import { FaBell, FaComments, FaMapMarkerAlt, FaMusic, FaShareSquare, FaTimes, FaUserPlus, FaVoteYea } from 'react-icons/fa';
import { getPushEnvironment, registerAndSubscribePush } from '../../utils/notifications';

interface NotificationPromptModalProps {
    uid: string;
    onClose: () => void;
    onEnabled: () => void;
}

const NotificationPromptModal: React.FC<NotificationPromptModalProps> = ({
    uid,
    onClose,
    onEnabled,
}) => {
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const env = getPushEnvironment();

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [loading, onClose]);

    const handleEnable = async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
            const result = await registerAndSubscribePush(uid);
            if (result.ok) {
                onEnabled();
            } else {
                setErrorMsg(result.reason || 'Could not enable notifications.');
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Something went wrong enabling notifications.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notif-prompt-title"
            onClick={() => !loading && onClose()}
        >
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    padding: '1.5rem',
                    maxWidth: '420px',
                    position: 'relative',
                }}
            >
                <button
                    type="button"
                    aria-label="Close notification prompt"
                    onClick={onClose}
                    disabled={loading}
                    style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(255,255,255,0.06)',
                        color: 'var(--text-main)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                    }}
                >
                    <FaTimes size={16} />
                </button>

                <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                    <div
                        style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '50%',
                            margin: '0 auto 0.75rem',
                            background: 'linear-gradient(135deg, rgba(187,134,252,0.22), rgba(3,218,198,0.22))',
                            border: '1px solid rgba(3,218,198,0.4)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--secondary)',
                        }}
                    >
                        <FaBell size={24} />
                    </div>
                    <h2 id="notif-prompt-title" style={{ margin: '0 0 0.4rem', fontSize: '1.35rem', color: 'var(--text-main)' }}>
                        {env.requiresHomeScreenInstall ? 'Install for iPhone Alerts' : 'Never Lose Your Herd'}
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                        {env.requiresHomeScreenInstall
                            ? 'Add Herd Search to your Home Screen so iOS Safari can send real-time festival notifications.'
                            : 'Turn on notifications to stay synced with your squad all weekend. You can customize every alert type in Settings.'}
                    </p>
                </div>

                {env.requiresHomeScreenInstall ? (
                    <div
                        style={{
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid var(--border)',
                            borderRadius: '12px',
                            padding: '1rem',
                            marginBottom: '1.25rem',
                            fontSize: '0.9rem',
                            color: 'var(--text-main)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaShareSquare color="#03dac6" size={18} style={{ flexShrink: 0 }} />
                            <span>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ color: '#bb86fc', fontWeight: 700, width: '18px', textAlign: 'center', flexShrink: 0 }}>+</span>
                            <span>2. Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaBell color="#03dac6" size={16} style={{ flexShrink: 0 }} />
                            <span>3. Open Herd Search from your Home Screen and tap <strong>Enable Notifications</strong>.</span>
                        </div>
                    </div>
                ) : (
                    <ul
                        style={{
                            listStyle: 'none',
                            padding: '0.85rem 1rem',
                            margin: '0 0 1.25rem',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border)',
                            borderRadius: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem',
                            fontSize: '0.88rem',
                            color: 'var(--text-main)',
                        }}
                    >
                        <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaMapMarkerAlt color="#03dac6" size={15} style={{ flexShrink: 0 }} />
                            <span>Friend check-ins at stages &amp; areas</span>
                        </li>
                        <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaVoteYea color="#bb86fc" size={15} style={{ flexShrink: 0 }} />
                            <span>Squad votes &amp; results</span>
                        </li>
                        <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaComments color="#03dac6" size={15} style={{ flexShrink: 0 }} />
                            <span>Squad group chat messages</span>
                        </li>
                        <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaUserPlus color="#bb86fc" size={15} style={{ flexShrink: 0 }} />
                            <span>Friend requests &amp; squad invites</span>
                        </li>
                        <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FaMusic color="#03dac6" size={15} style={{ flexShrink: 0 }} />
                            <span>15-minute reminders before your saved sets</span>
                        </li>
                    </ul>
                )}

                {errorMsg && (
                    <div
                        role="alert"
                        style={{
                            background: 'rgba(207, 102, 121, 0.14)',
                            border: '1px solid var(--error)',
                            color: '#ffb4c1',
                            borderRadius: '8px',
                            padding: '0.65rem 0.85rem',
                            fontSize: '0.85rem',
                            marginBottom: '1rem',
                        }}
                    >
                        {errorMsg}
                    </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {!env.requiresHomeScreenInstall && (
                        <button
                            type="button"
                            onClick={handleEnable}
                            disabled={loading}
                            className="btn btn-primary w-full"
                            style={{
                                minHeight: '48px',
                                background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                color: '#000',
                                fontWeight: 700,
                            }}
                        >
                            {loading ? 'Enabling...' : 'Enable Notifications'}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="btn btn-secondary w-full"
                        style={{ minHeight: '44px' }}
                    >
                        {env.requiresHomeScreenInstall ? 'Got it' : 'Not now'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NotificationPromptModal;
