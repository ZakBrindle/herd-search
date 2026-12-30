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
            <li><strong>Account Information:</strong> Your display name, email address, and profile photo provided when you sign in with Google or Apple, or create an account with email (Firebase Authentication). Apple does not give us a photo, and lets you hide your real email address from us.</li>
            <li><strong>Location Data:</strong> GPS coordinates or manually selected festival zones, shared only with your approved friends and active squad members. You can pause live tracking or enable Ghost Mode at any time.</li>
            <li><strong>Tent Pin:</strong> Where you put your tent on the map. Only you can see it, unless you turn on Share Tent Location with Friends. Then your friends and squad can see it too, until you turn it off.</li>
            <li><strong>Squad &amp; Social Activity:</strong> Friend connections, squad memberships, squad chat messages, votes, personal festival schedules, and daily festival recap stats.</li>
            <li><strong>Reports &amp; Blocks:</strong> The people you block, and any reports you send. A report includes your name, the reason and, if you report a message, a copy of that message. Only the Herd Search team can read reports, and we use them to keep people safe.</li>
            <li><strong>Notification Tokens:</strong> Push notification device tokens (Firebase Cloud Messaging) only when you opt in to alerts.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>2. How We Use Your Data</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            We use your information to run Herd Search: showing your location to your chosen squad/friends, delivering squad chat and push alerts you opt into, processing one-time upgrades, and generating your personal festival recap. We never sell your personal or location data to third parties, and we do not use it for advertising.
          </p>
          <p style={{ color: 'var(--text-muted)' }}>
            <strong>Understanding how the app is used:</strong> we count things like sign-ups, active users, messages sent, purchases and the busiest festival areas, so we can improve the app. Children are left out of these totals.
          </p>
          <p style={{ color: 'var(--text-muted)' }}>
            <strong>What the Herd Search team can see:</strong> to give support, fix problems and keep people safe, our admin screens list each adult account&rsquo;s name, email address, plan, purchases and activity totals. They do not show where a person is, or what their messages say unless someone reports a message. As we run the database, we could look up stored information directly, but only do so when we need to for support, safety or a legal request.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>3. Third-Party Processors</h2>
          <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-main)' }}>
            <li><strong>Google Firebase (Auth, Firestore, Cloud Messaging):</strong> Authentication, real-time database storage, and push notifications.</li>
            <li><strong>Stripe:</strong> Payment processing for one-time 30-day squad plans and the Personalise Package. We never see or store your card details.</li>
            <li><strong>Google Play:</strong> Payment processing for purchases made in the Android app. We receive an order reference, never your card details.</li>
            <li><strong>Apple:</strong> Sign in with Apple, notifications to iPhones, and payment processing for purchases made in the iPhone app. We receive a purchase reference, never your card details.</li>
            <li><strong>Vercel:</strong> Hosting of the web application and secure API endpoints.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>4. Location Privacy Controls</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Other people can see your live location only if you have accepted them as a friend or squad member. You may switch to manual check-in mode, enable Ghost Mode (masks your location for 1 hour), remove or block friends, or leave a squad at any time.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 id="children" style={{ fontSize: '1.15rem', color: 'var(--primary)', scrollMarginTop: '1rem' }}>5. Children</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            A parent or guardian who leads a squad can add their child, using a code. The child then uses a simpler version of Herd Search at herd-search.com/kids. It has no chat, friends list, adverts or purchases.
          </p>
          <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-main)' }}>
            <li><strong>What we hold:</strong> the first name or nickname and flag colour the parent chooses, the child's latest location, their squad votes, their settings and, if alerts are on, a notification token. We do not ask for a surname, age, email address or photo. We keep only the latest location, not a history.</li>
            <li><strong>Who sees it:</strong> everyone in the squad. The parent chooses who is in the squad. Other users cannot see it, and our admin screens do not show children or where they are.</li>
            <li><strong>When location is shared:</strong> only while Herd Search is open on the child's screen and the parent has a plan. The child always sees a message saying whether they can be seen.</li>
            <li><strong>Who controls it:</strong> the parent sets it up, agrees to it, and can remove the child at any time. That deletes the child's account and information straight away.</li>
            <li><strong>How long we keep it:</strong> until the parent removes the child, leaves the squad or deletes their own account. When the parent's plan ends, the child's account is deleted too.</li>
          </ul>
          <p style={{ color: 'var(--text-muted)' }}>
            <strong>If you are a child:</strong> your squad can see where you are on the map when Herd Search is open. If you do not want that, tell the grown-up who set it up. You, or a grown-up you trust, can also email us and we will help.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>6. Your Rights &amp; Data Deletion</h2>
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
