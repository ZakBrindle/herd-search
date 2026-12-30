import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../utils/platform';

export default function PrivacyPolicy() {
  return (
    <div
      style={{
        padding: '1.5rem',
        maxWidth: '800px',
        margin: '0 auto',
        fontFamily: 'Inter, system-ui, sans-serif',
        backgroundColor: 'var(--bg-color)',
        color: 'var(--text-main)',
        minHeight: 'calc(100vh - var(--safe-top))',
        boxSizing: 'border-box',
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
          lineHeight: 1.65,
        }}
      >
        <h1 style={{ marginTop: 0, color: 'var(--secondary)', fontSize: '1.75rem' }}>Privacy Policy</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Last Updated: December 2026
        </p>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>1. Information We Collect</h2>
          <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-main)' }}>
            <li><strong>Account Information:</strong> Your display name, email address, and profile photo provided when you sign in with Google or create an account with email (Firebase Authentication).</li>
            <li><strong>Location Data:</strong> GPS coordinates or manually selected festival zones, shared only with your approved friends and active squad members. You can pause live tracking or enable Ghost Mode at any time.</li>
            <li><strong>Squad &amp; Social Activity:</strong> Friend connections, squad memberships, squad chat messages, votes, personal festival schedules, and daily festival recap stats.</li>
            <li><strong>Reports &amp; Blocks:</strong> The people you block, and any reports you send. A report includes your name, the reason and, if you report a message, a copy of that message. Only the Herd Search team can read reports, and we use them to keep people safe.</li>
            <li><strong>Notification Tokens:</strong> Push notification device tokens (Firebase Cloud Messaging) only when you opt in to alerts.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>2. How We Use Your Data</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            We use your information strictly to power Herd Search features: showing your location to your chosen squad/friends, delivering squad chat and push alerts you opt into, processing one-time upgrades, and generating your personal festival recap. We never sell your personal or location data to third parties.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>3. Third-Party Processors</h2>
          <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-main)' }}>
            <li><strong>Google Firebase (Auth, Firestore, Cloud Messaging):</strong> Authentication, real-time database storage, and push notifications.</li>
            <li><strong>Stripe:</strong> Payment processing for one-time 30-day squad plans and the Personalise Package. We never see or store your card details.</li>
            <li><strong>Google Play:</strong> Payment processing for purchases made in the Android app. We receive an order reference, never your card details.</li>
            <li><strong>Vercel:</strong> Hosting of the web application and secure API endpoints.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>4. Location Privacy Controls</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Your live location is visible only to friends and squad members you explicitly accept. You may switch to manual check-in mode, enable Ghost Mode (masks your location for 1 hour), remove or block friends, or leave a squad at any time.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>5. Your Rights &amp; Data Deletion</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Under UK GDPR and applicable data protection laws, you have the right to access, correct, or permanently delete your data. You can delete your account instantly on our{' '}
            <Link to="/deleteaccount" style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
              Account Deletion page
            </Link>{' '}
            or email us directly at{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      </main>

      <footer style={{ marginTop: '2.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        &copy; {new Date().getFullYear()} Herd Search. All rights reserved.
      </footer>
    </div>
  );
}
