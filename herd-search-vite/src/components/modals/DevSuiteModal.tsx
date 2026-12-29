import React, { useEffect, useState } from 'react';
import {
    FaBolt,
    FaChartBar,
    FaChevronDown,
    FaComments,
    FaCreditCard,
    FaCrosshairs,
    FaDatabase,
    FaGift,
    FaHeadset,
    FaMapMarkedAlt,
    FaShieldAlt,
    FaSlidersH,
    FaTimes,
    FaTrash,
    FaUsers,
} from 'react-icons/fa';
import { PLANS } from '../../constants/plans';
import type { Tier, UserData } from '../../contexts/AuthContext';
import { isPrimaryDevUser, PRIMARY_DEV_EMAIL } from '../../utils/devAccess';
import { getPushEnvironment } from '../../utils/notifications';

interface OverlayIconItem {
    file: string;
    name: string;
}

interface GPSBounds {
    north: number;
    south: number;
    east: number;
    west: number;
}

interface DevSuiteModalProps {
    currentUserEmail?: string | null;
    currentUserEmailVerified?: boolean;
    currentUid: string;
    userData: UserData | null;
    areasCount: number;
    friendsCount: number;
    mapCalibration: GPSBounds | null;
    overlayIcons: OverlayIconItem[];
    activeOverlays: Record<string, boolean>;
    useSandboxStripe: boolean;
    showZones: boolean;
    upgradesEnabled: boolean;
    chatEnabled: boolean;
    chatHourlyLimit: string;
    whatsOnEnabled: boolean;
    forceNoIcons: boolean;
    gpsRefreshInterval: number;
    isDevMode: boolean;
    onClose: () => void;
    onToggleDevMode: () => void;
    onToggleSandboxStripe: (val: boolean) => void;
    onToggleShowZones: (val: boolean) => void;
    onToggleUpgradesEnabled: (val: boolean) => Promise<void>;
    onToggleChatEnabled: (val: boolean) => Promise<void>;
    onChangeChatHourlyLimit: (val: string) => Promise<void>;
    onToggleWhatsOnEnabled: (val: boolean) => Promise<void>;
    onToggleForceNoIcons: (val: boolean) => Promise<void>;
    onToggleOverlayIcon: (file: string, nextVal: boolean) => Promise<void>;
    onChangeGpsInterval: (seconds: number) => Promise<void>;
    onOpenLocations: () => void;
    onOpenCalibrateGps: () => void;
    onOpenDevStats: () => void;
    onOpenBilling: () => void;
    onOpenAllUsers: () => void;
    onOpenAdminSupport: () => void;
    onOpenFeedbackLogs: () => void;
    onOverrideTier: (tier: Tier) => Promise<void>;
    onWipePurchaseHistory: () => Promise<void>;
    onPreviewDailyWrapped: () => void;
    onPreviewFestivalWrapped: () => void;
}

type DevTab = 'dashboards' | 'features' | 'map' | 'system';

const DevSwitch: React.FC<{
    checked: boolean;
    label: string;
    description?: string;
    accent?: string;
    onToggle: () => void;
}> = ({ checked, label, description, accent = 'var(--secondary)', onToggle }) => (
    <div
        style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '14px 16px',
            background: 'rgba(255,255,255,0.03)',
            border: `1px solid ${checked ? 'rgba(3,218,198,0.35)' : 'rgba(255,255,255,0.08)'}`,
            borderRadius: '12px',
        }}
    >
        <div>
            <div style={{ fontWeight: 600, fontSize: '0.94rem', color: '#fff' }}>{label}</div>
            {description && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {description}
                </div>
            )}
        </div>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={onToggle}
            style={{
                width: '48px',
                height: '28px',
                borderRadius: '999px',
                border: 'none',
                padding: '3px',
                background: checked ? accent : '#444',
                cursor: 'pointer',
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
                    background: '#fff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
                }}
            />
        </button>
    </div>
);

const DevSuiteModal: React.FC<DevSuiteModalProps> = (props) => {
    const [tab, setTab] = useState<DevTab>('dashboards');
    const [showOverlays, setShowOverlays] = useState(false);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') props.onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [props]);

    // Hard secondary access guard — strictly z4kbrindle@gmail.com only
    if (!isPrimaryDevUser(props.currentUserEmail, props.currentUserEmailVerified)) {
        return null;
    }

    const pushEnv = getPushEnvironment();

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Herd Search Dev Suite"
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 100000,
                background: '#0b0b12',
                color: '#fff',
                display: 'flex',
                flexDirection: 'column',
                fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            }}
        >
            {/* Top Bar */}
            <header
                style={{
                    padding: '14px 18px',
                    paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))',
                    background: 'rgba(18, 18, 28, 0.96)',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    marginBottom: 0,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                        style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '12px',
                            background: 'linear-gradient(135deg, #bb86fc, #03dac6)',
                            color: '#000',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        <FaBolt size={18} />
                    </div>
                    <div>
                        <div style={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.2px' }}>
                            Dev Suite
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <FaShieldAlt size={10} /> {PRIMARY_DEV_EMAIL}
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    aria-label="Close Dev Suite"
                    onClick={props.onClose}
                    style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        border: '1px solid rgba(255,255,255,0.12)',
                        background: 'rgba(255,255,255,0.05)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                    }}
                >
                    <FaTimes size={17} />
                </button>
            </header>

            {/* Tab Bar */}
            <nav
                aria-label="Dev Suite sections"
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '6px',
                    padding: '10px 14px',
                    background: '#11111b',
                    borderBottom: '1px solid rgba(255,255,255,0.07)',
                }}
            >
                {([
                    { id: 'dashboards', label: 'Tools', icon: <FaChartBar size={14} /> },
                    { id: 'features', label: 'Flags', icon: <FaSlidersH size={14} /> },
                    { id: 'map', label: 'Map/GPS', icon: <FaMapMarkedAlt size={14} /> },
                    { id: 'system', label: 'System', icon: <FaDatabase size={14} /> },
                ] as Array<{ id: DevTab; label: string; icon: React.ReactNode }>).map((item) => {
                    const active = tab === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            style={{
                                minHeight: '42px',
                                borderRadius: '10px',
                                border: active ? '1px solid rgba(3,218,198,0.5)' : '1px solid transparent',
                                background: active ? 'rgba(3,218,198,0.14)' : 'rgba(255,255,255,0.03)',
                                color: active ? 'var(--secondary)' : 'var(--text-muted)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                cursor: 'pointer',
                            }}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            {/* Scrollable Body */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '18px 16px calc(28px + env(safe-area-inset-bottom, 0px))',
                    maxWidth: '680px',
                    width: '100%',
                    margin: '0 auto',
                    boxSizing: 'border-box',
                }}
            >
                {tab === 'dashboards' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div>
                            <h3 style={{ margin: '0 0 10px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                                Admin Dashboards
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                                {[
                                    { label: 'Dev Stats', sub: 'Live KPIs & charts', icon: <FaChartBar color="#03dac6" size={18} />, onClick: props.onOpenDevStats },
                                    { label: 'Billing Admin', sub: 'Sales & tier overrides', icon: <FaCreditCard color="#bb86fc" size={18} />, onClick: props.onOpenBilling },
                                    { label: 'All Users', sub: 'Directory & squads', icon: <FaUsers color="#4facfe" size={18} />, onClick: props.onOpenAllUsers },
                                    { label: 'Support Desk', sub: 'Open user tickets', icon: <FaHeadset color="#ffb74d" size={18} />, onClick: props.onOpenAdminSupport },
                                    { label: 'Feedback Logs', sub: 'Ratings & reviews', icon: <FaComments color="#f093fb" size={18} />, onClick: props.onOpenFeedbackLogs },
                                    {
                                        label: props.isDevMode ? 'Exit Map Edit' : 'Map Edit Mode',
                                        sub: 'Draw zones on map',
                                        icon: <FaCrosshairs color={props.isDevMode ? '#ff5252' : '#03dac6'} size={18} />,
                                        onClick: () => {
                                            props.onToggleDevMode();
                                            props.onClose();
                                        },
                                    },
                                ].map((tile) => (
                                    <button
                                        key={tile.label}
                                        type="button"
                                        onClick={tile.onClick}
                                        style={{
                                            textAlign: 'left',
                                            padding: '14px',
                                            borderRadius: '14px',
                                            background: 'rgba(255,255,255,0.035)',
                                            border: '1px solid rgba(255,255,255,0.09)',
                                            color: '#fff',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '8px',
                                            minHeight: '86px',
                                        }}
                                    >
                                        {tile.icon}
                                        <div>
                                            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{tile.label}</div>
                                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>{tile.sub}</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h3 style={{ margin: '0 0 10px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                                Wrapped QA Previews
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                                <button
                                    type="button"
                                    onClick={props.onPreviewDailyWrapped}
                                    className="btn btn-secondary"
                                    style={{ minHeight: '48px', background: 'rgba(187,134,252,0.12)', borderColor: 'rgba(187,134,252,0.35)' }}
                                >
                                    <FaGift color="#bb86fc" /> Test Daily Wrapped
                                </button>
                                <button
                                    type="button"
                                    onClick={props.onPreviewFestivalWrapped}
                                    className="btn btn-secondary"
                                    style={{ minHeight: '48px', background: 'rgba(253,187,45,0.12)', borderColor: 'rgba(253,187,45,0.35)' }}
                                >
                                    <FaGift color="#fdbb2d" /> Test Festival Wrapped
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'features' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <h3 style={{ margin: '0 0 2px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                            Global Feature Flags
                        </h3>

                        <DevSwitch
                            checked={props.upgradesEnabled}
                            label="Users Can Upgrade"
                            description="Global kill-switch for Stripe checkout on Upgrade page"
                            onToggle={() => props.onToggleUpgradesEnabled(!props.upgradesEnabled)}
                        />

                        <DevSwitch
                            checked={props.chatEnabled}
                            label="Squad Chat Feature"
                            description="Enable or disable Squad Chat tab globally"
                            onToggle={() => props.onToggleChatEnabled(!props.chatEnabled)}
                        />

                        {props.chatEnabled && (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '12px 16px',
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: '12px',
                                }}
                            >
                                <label htmlFor="dev-chat-limit" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                                    Chat Hourly Rate Limit
                                </label>
                                <select
                                    id="dev-chat-limit"
                                    value={props.chatHourlyLimit}
                                    onChange={(e) => props.onChangeChatHourlyLimit(e.target.value)}
                                    style={{
                                        background: '#1a1a26',
                                        color: '#fff',
                                        border: '1px solid #444',
                                        borderRadius: '8px',
                                        padding: '8px 12px',
                                        fontWeight: 600,
                                    }}
                                >
                                    {['3', '5', '10', '15', '20', 'Unlimited'].map((v) => (
                                        <option key={v} value={v}>{v}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <DevSwitch
                            checked={props.whatsOnEnabled}
                            label="What's On Programme"
                            description="Show stage timetables & schedule copy tab"
                            onToggle={() => props.onToggleWhatsOnEnabled(!props.whatsOnEnabled)}
                        />

                        <h3 style={{ margin: '12px 0 2px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                            Payment &amp; Account Testing
                        </h3>

                        <DevSwitch
                            checked={props.useSandboxStripe}
                            label="Stripe Sandbox Mode (Local)"
                            description="Admin-only test checkout sessions on this device"
                            accent="#bb86fc"
                            onToggle={() => props.onToggleSandboxStripe(!props.useSandboxStripe)}
                        />

                        <div
                            style={{
                                padding: '14px 16px',
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: '12px',
                            }}
                        >
                            <label htmlFor="dev-tier-override" style={{ display: 'block', marginBottom: '8px', fontSize: '0.88rem', fontWeight: 700, color: 'var(--primary)' }}>
                                Override My Tier
                            </label>
                            <select
                                id="dev-tier-override"
                                className="input-field"
                                style={{ marginBottom: 0 }}
                                value={props.userData?.tier || 'free'}
                                onChange={(e) => props.onOverrideTier(e.target.value as Tier)}
                            >
                                <option value="free">Free</option>
                                {PLANS.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={props.onWipePurchaseHistory}
                            className="btn btn-danger w-full"
                            style={{ minHeight: '46px', marginTop: '4px' }}
                        >
                            <FaTrash size={13} /> Wipe My Purchase History &amp; Reset to Free
                        </button>
                    </div>
                )}

                {tab === 'map' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <h3 style={{ margin: '0 0 2px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                            Map &amp; GPS Engineering
                        </h3>

                        <DevSwitch
                            checked={props.showZones}
                            label="Show Polygon Zones on Map"
                            description="Render area boundaries for debugging hit-tests"
                            onToggle={() => props.onToggleShowZones(!props.showZones)}
                        />

                        <DevSwitch
                            checked={props.forceNoIcons}
                            label="Force 'No Icons' Map Globally"
                            description="Override user map style with custom overlay layer"
                            onToggle={() => props.onToggleForceNoIcons(!props.forceNoIcons)}
                        />

                        {props.forceNoIcons && (
                            <div
                                style={{
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: '12px',
                                    overflow: 'hidden',
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => setShowOverlays((prev) => !prev)}
                                    style={{
                                        width: '100%',
                                        minHeight: '46px',
                                        padding: '12px 16px',
                                        background: 'transparent',
                                        border: 'none',
                                        color: '#fff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                    }}
                                >
                                    <span>Configure Overlay Icons ({Object.values(props.activeOverlays).filter(Boolean).length} active)</span>
                                    <FaChevronDown style={{ transform: showOverlays ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                                </button>
                                {showOverlays && (
                                    <div style={{ padding: '0 12px 12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                                        {props.overlayIcons.map((ov) => {
                                            const enabled = Boolean(props.activeOverlays[ov.file]);
                                            return (
                                                <button
                                                    key={ov.file}
                                                    type="button"
                                                    onClick={() => props.onToggleOverlayIcon(ov.file, !enabled)}
                                                    style={{
                                                        padding: '10px',
                                                        borderRadius: '8px',
                                                        border: `1px solid ${enabled ? 'var(--secondary)' : '#333'}`,
                                                        background: enabled ? 'rgba(3,218,198,0.14)' : '#141420',
                                                        color: enabled ? 'var(--secondary)' : '#ccc',
                                                        fontSize: '0.78rem',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                        textAlign: 'left',
                                                    }}
                                                >
                                                    {enabled ? '✓ ' : ''}{ov.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        <div
                            style={{
                                padding: '14px 16px',
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: '12px',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                <label htmlFor="dev-gps-interval" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                                    GPS Refresh Interval
                                </label>
                                <strong style={{ color: 'var(--secondary)' }}>{props.gpsRefreshInterval}s</strong>
                            </div>
                            <input
                                id="dev-gps-interval"
                                type="range"
                                min={5}
                                max={60}
                                step={5}
                                value={Math.max(5, Math.min(60, props.gpsRefreshInterval))}
                                onChange={(e) => props.onChangeGpsInterval(Number(e.target.value))}
                                style={{ width: '100%', accentColor: '#03dac6' }}
                            />
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                Higher intervals preserve festival battery life (recommended: 30–60s).
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
                            <button type="button" onClick={props.onOpenLocations} className="btn btn-secondary" style={{ minHeight: '46px' }}>
                                Manage Zones ({props.areasCount})
                            </button>
                            <button type="button" onClick={props.onOpenCalibrateGps} className="btn btn-primary" style={{ minHeight: '46px' }}>
                                Calibrate GPS
                            </button>
                        </div>
                    </div>
                )}

                {tab === 'system' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <h3 style={{ margin: '0 0 2px', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>
                            Live Diagnostics
                        </h3>
                        {[
                            { label: 'Admin Account', value: props.currentUserEmail || 'Unknown' },
                            { label: 'Firebase UID', value: props.currentUid },
                            { label: 'Squad ID', value: props.userData?.squadId || 'None' },
                            { label: 'Loaded Zones / Friends', value: `${props.areasCount} zones • ${props.friendsCount} friends` },
                            { label: 'Push Permission', value: `${pushEnv.permission} (${pushEnv.isStandalone ? 'PWA Standalone' : 'Browser'})` },
                            { label: 'VAPID Key Configured', value: import.meta.env.VITE_FIREBASE_VAPID_KEY ? 'Yes' : 'Missing' },
                            {
                                label: 'GPS Bounds (NW → SE)',
                                value: props.mapCalibration
                                    ? `${props.mapCalibration.north.toFixed(5)}, ${props.mapCalibration.west.toFixed(5)} → ${props.mapCalibration.south.toFixed(5)}, ${props.mapCalibration.east.toFixed(5)}`
                                    : 'Not calibrated',
                            },
                        ].map((row) => (
                            <div
                                key={row.label}
                                style={{
                                    padding: '12px 14px',
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.07)',
                                    borderRadius: '10px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '3px',
                                }}
                            >
                                <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                                    {row.label}
                                </span>
                                <span style={{ fontSize: '0.86rem', color: '#fff', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                    {row.value}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DevSuiteModal;
