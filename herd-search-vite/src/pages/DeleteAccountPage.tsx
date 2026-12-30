import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiPost } from '../utils/apiClient';
import { SUPPORT_EMAIL } from '../utils/platform';
import { backedOut, confirmWithApple, usesProvider } from '../utils/signIn';

export default function DeleteAccountPage() {
  const { currentUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [disconnectApple, setDisconnectApple] = useState(false);
  const usesApple = Boolean(currentUser && usesProvider(currentUser, 'apple.com'));

  const handleSelfDelete = async () => {
    if (!currentUser || confirmText.trim().toUpperCase() !== 'DELETE' || deleting) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      let apple: Awaited<ReturnType<typeof confirmWithApple>> | undefined;
      if (usesApple) {
        try {
          apple = await confirmWithApple(currentUser);
        } catch (err) {
          if (backedOut(err)) {
            setErrorMsg('Nothing has been deleted. Please confirm with Apple to delete your account.');
            setDeleting(false);
            return;
          }
          // A problem at Apple must not stop someone deleting their account
          console.error('Could not confirm with Apple:', err);
        }
      }
      const { appleDisconnected } = await apiPost<{ appleDisconnected?: boolean }>('/api/squad-actions', { action: 'deleteAccount', apple });
      if (usesApple && !appleDisconnected) setDisconnectApple(true);
      await signOut().catch(() => {});
      if (!usesApple || appleDisconnected) navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Account deletion failed. Please try again or email support.');
      setDeleting(false);
    }
  };

  return (
    <div
      style={{
        padding: '1.5rem',
        maxWidth: '640px',
        margin: '0 auto',
        fontFamily: 'Inter, system-ui, sans-serif',
        backgroundColor: 'var(--bg-color)',
        color: 'var(--text-main)',
        minHeight: 'calc(100vh - var(--safe-top))',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
        userSelect: 'text',
      }}
    >
      <div>
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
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
            padding: '1.75rem',
            borderRadius: '16px',
            border: '1px solid var(--border)',
            lineHeight: 1.6,
          }}
        >
          <h1 style={{ color: 'var(--error)', marginTop: 0, marginBottom: '0.75rem', fontSize: '1.5rem' }}>
            Delete Your Account &amp; Data
          </h1>

          <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: '1.25rem' }}>
            Deleting your account permanently removes your profile, location history, schedule, friendships, tent pin, squad memberships and any child accounts you added. This action cannot be undone.
          </p>

          {disconnectApple && (
            <p role="status" style={{ border: '1px solid var(--secondary)', borderRadius: '12px', padding: '1rem' }}>
              <strong>Your account has been deleted.</strong> We could not disconnect Herd Search from your Apple account. To do it yourself, open <strong>Settings</strong> on your iPhone, tap your name, then <strong>Sign in with Apple</strong>, choose Herd Search and tap <strong>Delete</strong>. You can also do it at account.apple.com.
            </p>
          )}

          {currentUser && !disconnectApple && (
            <div
              style={{
                background: 'rgba(207, 102, 121, 0.1)',
                border: '1px solid var(--error)',
                borderRadius: '12px',
                padding: '1.25rem',
                marginBottom: '1.5rem',
              }}
            >
              <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem', color: '#ffb4c1' }}>
                Instant Self-Service Deletion
              </h2>
              <p style={{ margin: '0 0 1rem', fontSize: '0.9rem', color: 'var(--text-main)' }}>
                Signed in as <strong>{currentUser.email || currentUser.displayName}</strong>. Type <strong>DELETE</strong> below to permanently delete your account right now.
                {usesApple && ' Apple will ask you to confirm it is you.'}
              </p>
              <p style={{ margin: '0 0 1rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                Plans do not renew, so you will not be charged again. Any days left on your plan are lost.
              </p>

              <label htmlFor="delete-confirm-input" style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>
                Type DELETE to confirm
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                className="input-field"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                disabled={deleting}
              />

              {errorMsg && (
                <p role="alert" style={{ color: '#ffb4c1', fontSize: '0.85rem', margin: '0 0 1rem' }}>
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                className="btn btn-danger w-full"
                disabled={confirmText.trim().toUpperCase() !== 'DELETE' || deleting}
                onClick={handleSelfDelete}
                style={{
                  minHeight: '46px',
                  opacity: confirmText.trim().toUpperCase() !== 'DELETE' || deleting ? 0.5 : 1,
                }}
              >
                {deleting ? 'Deleting Account...' : 'Permanently Delete My Account'}
              </button>
            </div>
          )}

          <div
            style={{
              backgroundColor: 'rgba(255,255,255,0.03)',
              borderLeft: '4px solid var(--secondary)',
              padding: '1rem',
              borderRadius: '8px',
            }}
          >
            <h2 style={{ margin: '0 0 0.4rem', fontSize: '1rem', color: 'var(--secondary)' }}>
              Need manual assistance?
            </h2>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-main)' }}>
              Email{' '}
              <a href={`mailto:${SUPPORT_EMAIL}?subject=Account%20Deletion%20Request`} style={{ color: 'var(--secondary)', fontWeight: 700, textDecoration: 'underline' }}>
                {SUPPORT_EMAIL}
              </a>{' '}
              from the email address associated with your Herd Search account with the subject line <strong>&ldquo;Account Deletion Request&rdquo;</strong>.
            </p>
          </div>
        </main>
      </div>

      <footer style={{ marginTop: '2.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        &copy; {new Date().getFullYear()} Herd Search. All rights reserved.
      </footer>
    </div>
  );
}
