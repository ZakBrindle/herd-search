import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../utils/platform';

export default function TermsOfService() {
    return (
        <div
            style={{
                padding: '1.5rem',
                maxWidth: '800px',
                margin: '0 auto',
                color: 'var(--text-main)',
                fontFamily: 'Inter, system-ui, sans-serif',
                lineHeight: 1.65,
                minHeight: 'calc(100vh - var(--safe-top))',
                userSelect: 'text',
            }}
        >
            <header
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    marginBottom: '2rem',
                    padding: '0.85rem 1.25rem',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: '14px',
                    border: '1px solid var(--border)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 800, fontSize: '1.25rem' }}>
                    <img src="/logo-main.png" alt="Herd Search" style={{ width: '32px', height: '32px', borderRadius: '6px' }} />
                    <span className="logo">Herd Search</span>
                </div>
                <Link to="/" className="btn btn-secondary" style={{ textDecoration: 'none', padding: '0.55rem 1rem', minHeight: '44px' }}>
                    Back to App
                </Link>
            </header>

            <main
                style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '16px',
                    padding: '1.75rem',
                }}
            >
                <h1 style={{ marginTop: 0, color: 'var(--secondary)', fontSize: '1.75rem' }}>Terms of Service</h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                    Last Updated: December 2026
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>1. Acceptance of Terms</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    By accessing or using Herd Search (&ldquo;the App&rdquo;), you agree to be bound by these Terms of Service. If you do not agree, please do not use the App.
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>2. Nature of Service &amp; Disclaimers</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    Herd Search is an independent companion application created to help festival attendees locate friends and coordinate meetups. We are not affiliated with, endorsed by, or officially connected to Beat-Herder Festival, Kendal Calling or their organisers.
                </p>
                <p style={{ color: 'var(--text-muted)' }}>
                    <strong style={{ color: '#ffb74d' }}>Important:</strong> GPS accuracy, push notifications, and real-time updates depend on device hardware, browser permissions, and mobile network availability at crowded festival sites. Herd Search is provided &ldquo;as is&rdquo; without warranties of uninterrupted connectivity and must not be relied upon as an emergency service.
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>3. Payments &amp; Refunds</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    Upgrading a squad tier is a one-time payment granting 30 days of expanded squad capacity (no automatic recurring billing). The Personalise Package is a one-time permanent unlock. Payments are processed securely by Stripe on the website, by Google Play in the Android app and by Apple in the iPhone app. Google Play and App Store purchases are also covered by that shop's refund policy. If you experience a billing issue, contact support within 14 days.
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>4. User Conduct</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    You agree not to attempt to bypass payment or security controls, or use location sharing unlawfully. You must not send or share objectionable content, or behave in an objectionable way towards other people. That includes bullying, harassment, stalking, threats, hate speech, sexual content or advances, content that harms or exploits children, violence, scams, spam and pretending to be someone else.
                </p>
                <p style={{ color: 'var(--text-muted)' }}>
                    You can report or block anyone from their profile, their request or their chat messages. We review reports, and may remove content or suspend accounts that break these terms.
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>5. Child Accounts</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    You may only add a child if you are their parent or guardian. You are responsible for who is in your squad, because everyone in it can see your child&rsquo;s location. Tell your child about it before you set it up.
                </p>
                <p style={{ color: 'var(--text-muted)' }}>
                    <strong style={{ color: '#ffb74d' }}>Important:</strong> a child&rsquo;s location only updates while Herd Search is open on their screen, and alerts may arrive late or not at all. It does not replace supervision. If a child is missing, tell festival staff straight away, or call 999.
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>6. Privacy &amp; Account Deletion</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                    Please review our{' '}
                    <Link to="/privacypolicy" style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
                        Privacy Policy
                    </Link>
                    . You can permanently delete your account at any time on the{' '}
                    <Link to="/deleteaccount" style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
                        Delete Account page
                    </Link>
                    .
                </p>

                <h2 style={{ color: 'var(--primary)', fontSize: '1.15rem' }}>7. Contact</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
                    Questions or support inquiries:{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
                        {SUPPORT_EMAIL}
                    </a>
                </p>
            </main>
        </div>
    );
}
