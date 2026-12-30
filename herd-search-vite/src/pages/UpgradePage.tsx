import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth, type Tier, type UserData } from '../contexts/AuthContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { PLANS, TIER_LIMITS } from '../constants/plans';
import { apiPost } from '../utils/apiClient';
import { isNativeApp } from '../utils/platform';
import { STORE_NAME, buyInApp, getStorePrices, syncStorePurchases } from '../utils/storeBilling';
import { FaChevronLeft } from 'react-icons/fa';

const UpgradePage = () => {
    const { currentUser, userData } = useAuth();
    const navigate = useNavigate();
    const [upgradesEnabled, setUpgradesEnabled] = useState(true);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

    // Phone apps only: what the shop will charge. Null while loading, empty when the shop is unavailable.
    const [storePrices, setStorePrices] = useState<Record<string, string> | null>(null);

    useEffect(() => {
        if (!isNativeApp) return;
        getStorePrices().then(setStorePrices).catch((err) => {
            console.warn('Shop prices unavailable:', err);
            setStorePrices({});
        });
    }, []);

    // Only verified dev/admins may toggle sandbox mode
    const useSandboxStripe = Boolean(userData?.isDev && localStorage.getItem('useSandboxStripe') === 'true');

    useEffect(() => {
        const unsub = onSnapshot(
            doc(db, 'config', 'payments'),
            (docSnap) => {
                if (docSnap.exists() && docSnap.data().upgradesEnabled !== undefined) {
                    setUpgradesEnabled(Boolean(docSnap.data().upgradesEnabled));
                }
            },
            (err) => {
                console.warn('Could not load payments config:', err);
            }
        );
        return () => unsub();
    }, []);

    const hasActiveSubscription = (user: UserData | null) => {
        if (!user) return false;
        if (!user.tier || user.tier === 'free') return false;
        if (!user.subscriptionExpiry) return false;
        return user.subscriptionExpiry > Date.now();
    };

    const currentTier: Tier = hasActiveSubscription(userData) ? (userData?.tier || 'free') : 'free';
    const currentLimit = TIER_LIMITS[currentTier] ?? 0;

    const handleUpgrade = async (planId: Tier) => {
        if (!currentUser || loading) return;

        if (!upgradesEnabled && !userData?.isDev) {
            setFeedback({ type: 'error', text: 'Upgrades are currently paused by the developer.' });
            return;
        }

        setLoading(true);
        setFeedback(null);

        try {
            if (isNativeApp) {
                const result = await buyInApp(planId, currentUser.uid);
                if (result === 'success') {
                    setFeedback({ type: 'success', text: 'You are all set! Your 30 days start now.' });
                    setTimeout(() => navigate('/'), 1200);
                } else if (result === 'pending') {
                    setFeedback({ type: 'success', text: 'Payment pending. Your pass starts as soon as ' + STORE_NAME + ' confirms it.' });
                }
                return;
            }

            const data = await apiPost<{ url?: string; sessionId?: string; purchaseId?: string }>(
                '/api/create-checkout-session',
                {
                    tierId: planId,
                    sandboxMode: useSandboxStripe,
                    successUrl: window.location.origin,
                    cancelUrl: window.location.origin,
                }
            );

            if (data.url) {
                localStorage.setItem('pendingPlan', planId);
                if (data.purchaseId) localStorage.setItem('pendingPurchaseId', data.purchaseId);
                if (data.sessionId) localStorage.setItem('pendingStripeSessionId', data.sessionId);
                window.location.href = data.url;
            } else {
                setFeedback({ type: 'error', text: 'Failed to initiate checkout. Please try again.' });
            }
        } catch (error) {
            console.error('Upgrade failed:', error);
            setFeedback({
                type: 'error',
                text: error instanceof Error ? error.message : 'Something went wrong. Please try again.',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleRestorePurchase = async () => {
        if (!currentUser || loading) return;
        setLoading(true);
        setFeedback(null);

        try {
            await syncStorePurchases(currentUser.uid, true).catch(() => 0);
            const res = await apiPost<{
                restored: boolean;
                restoredTier?: string | null;
                restoredPersonalise?: boolean;
                message?: string;
            }>('/api/restore-purchases', {});

            if (res.restored) {
                const parts: string[] = [];
                if (res.restoredTier) parts.push(`${res.restoredTier.toUpperCase()} squad plan`);
                if (res.restoredPersonalise) parts.push('Personalise Package');
                setFeedback({ type: 'success', text: `Restored: ${parts.join(' + ')}!` });
                setTimeout(() => navigate('/'), 1200);
            } else {
                setFeedback({ type: 'error', text: res.message || 'No active completed purchases found for your account.' });
            }
        } catch (error) {
            console.error('Restore failed:', error);
            setFeedback({
                type: 'error',
                text: error instanceof Error ? error.message : 'Something went wrong while restoring.',
            });
        } finally {
            setLoading(false);
        }
    };

    const visiblePlans = PLANS.filter((p) => {
        if (p.id === 'dev_tier_test' && !userData?.isDev) return false;
        if (isNativeApp && !storePrices?.[p.id]) return false;
        if (useSandboxStripe) return true;
        // Show the current plan (to extend it) and anything bigger
        return p.limit >= currentLimit;
    });

    return (
        <div
            style={{
                minHeight: 'calc(100vh - var(--safe-top))',
                background: 'var(--bg-color)',
                color: 'var(--text-main)',
                padding: '1.5rem',
                maxWidth: '720px',
                margin: '0 auto',
                fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            }}
        >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
                <button
                    type="button"
                    aria-label="Go back"
                    onClick={() => navigate(-1)}
                    style={{
                        background: 'rgba(255,255,255,0.1)',
                        border: 'none',
                        color: 'white',
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                    }}
                >
                    <FaChevronLeft />
                </button>
                <img src="/logo-main.png" alt="Herd Search Logo" style={{ height: '56px', width: 'auto' }} />
                <div style={{ width: '44px' }} />
            </div>

            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <h1
                    style={{
                        fontSize: '2rem',
                        fontWeight: 800,
                        marginBottom: '0.5rem',
                        background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                    }}
                >
                    Upgrade Plan ⚡
                </h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '1rem', margin: 0 }}>
                    Expand your squad and never lose your friends.
                </p>
            </div>

            {feedback && (
                <div
                    // The buttons are further down a long page, so bring the answer into view
                    ref={(el) => el?.scrollIntoView({ block: 'center' })}
                    role="alert"
                    style={{
                        marginBottom: '1.5rem',
                        padding: '0.9rem 1rem',
                        borderRadius: '12px',
                        background: feedback.type === 'success' ? 'rgba(3,218,198,0.12)' : 'rgba(207,102,121,0.14)',
                        border: `1px solid ${feedback.type === 'success' ? 'var(--secondary)' : 'var(--error)'}`,
                        color: feedback.type === 'success' ? 'var(--secondary)' : '#ffb4c1',
                        textAlign: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                    }}
                >
                    {feedback.text}
                </div>
            )}

            {/* Current Plan Badge */}
            <div
                style={{
                    background: 'var(--bg-card)',
                    borderRadius: '12px',
                    padding: '1rem',
                    marginBottom: '2rem',
                    border: '1px solid var(--border)',
                    textAlign: 'center',
                }}
            >
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Current Plan: </span>
                <strong style={{ color: 'var(--secondary)', textTransform: 'capitalize' }}>{currentTier}</strong>
                {currentTier === 'festival' && (
                    <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        You&apos;re already on our highest plan! You can extend it for another 30 days below.
                    </p>
                )}
            </div>

            {isNativeApp && visiblePlans.length === 0 && (
                <p role="status" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    {storePrices === null
                        ? 'Loading plans...'
                        : `Plans are unavailable right now. Check that you are signed in to ${STORE_NAME} and online, then try again.`}
                </p>
            )}

            {/* Pricing Grid */}
            <div className="pricing-grid" style={{ marginBottom: '3rem' }}>
                {visiblePlans.map((plan) => (
                    <div
                        key={plan.id}
                        className="pricing-card"
                        style={{
                            opacity: loading || (!upgradesEnabled && !userData?.isDev) ? 0.7 : 1,
                        }}
                    >
                        <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem', textAlign: 'center' }}>{plan.name}</h3>

                        <div style={{ width: '100%', marginBottom: '1rem' }}>
                            {plan.id === 'basic' && <img src="/tier_2_people.png" alt="Just the 2 of us" style={{ width: '100%', height: 'auto', borderRadius: '8px' }} />}
                            {plan.id === 'standard' && <img src="/tier_4_people.png" alt="Squad of 4" style={{ width: '100%', height: 'auto', borderRadius: '8px' }} />}
                            {plan.id === 'premium' && <img src="/tier_9_people.png" alt="Full Squad" style={{ width: '100%', height: 'auto', borderRadius: '8px' }} />}
                            {plan.id === 'festival' && <img src="/tier_21_people.png" alt="Festival Group" style={{ width: '100%', height: 'auto', borderRadius: '8px' }} />}
                        </div>

                        <p className="pricing-price">{storePrices?.[plan.id] || plan.price}</p>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '1rem' }}>
                            Up to {plan.limit} {plan.limit === 1 ? 'Friend' : 'Friends'}
                        </p>

                        <button
                            type="button"
                            className="btn btn-primary w-full"
                            disabled={loading || (!upgradesEnabled && !userData?.isDev)}
                            onClick={() => handleUpgrade(plan.id as Tier)}
                            style={{
                                minHeight: '46px',
                                background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                border: 'none',
                                color: '#000',
                                fontWeight: 700,
                            }}
                        >
                            {loading
                                ? 'Please wait...'
                                : !upgradesEnabled && !userData?.isDev
                                    ? 'Paused'
                                    : currentTier === plan.id
                                        ? 'Extend 30 Days'
                                        : 'Select Plan'}
                        </button>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', lineHeight: 1.35, marginTop: '12px', textAlign: 'center' }}>
                            By purchasing, you agree to our{' '}
                            <Link to="/terms" style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
                                Terms of Service
                            </Link>
                            .
                        </p>
                    </div>
                ))}
            </div>

            <div style={{ textAlign: 'center', padding: '0 1rem', marginBottom: '2rem' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '1rem' }}>
                    All plans are one-time payments for 30 days of access. No recurring auto-billing.
                </p>

                <div style={{ marginTop: '2rem', borderTop: '1px solid var(--border)', paddingTop: '2rem' }}>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                        Already paid but still on Free?
                    </p>
                    <button
                        type="button"
                        onClick={handleRestorePurchase}
                        disabled={loading}
                        className="btn btn-secondary"
                        style={{ minHeight: '44px' }}
                    >
                        {loading ? 'Checking...' : 'Restore Purchase'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UpgradePage;
