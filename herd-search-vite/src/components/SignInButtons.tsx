import { useState } from 'react';
import { FaApple } from 'react-icons/fa';
import { signInWith, type ProviderId } from '../utils/signIn';

const buttonStyle = {
    background: 'white', color: '#1a1a1a', border: 'none', borderRadius: '50px', boxShadow: '0 4px 20px rgba(255,255,255,0.15)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
    width: '100%', maxWidth: '320px', minHeight: '48px', padding: '12px 24px', marginBottom: '12px',
    fontSize: '1.05rem', fontWeight: 'bold',
} as const;

/** Apple's rules say its button must be as easy to see as the others, so both look the same. */
const PROVIDERS: { id: ProviderId; label: string; logo: React.ReactNode }[] = [
    {
        id: 'google.com', label: 'Sign in with Google',
        logo: <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" width="20" />,
    },
    { id: 'apple.com', label: 'Sign in with Apple', logo: <FaApple size={22} color="#000" aria-hidden="true" /> },
];

export default function SignInButtons() {
    const [busy, setBusy] = useState<ProviderId | null>(null);
    const [error, setError] = useState<string | null>(null);

    const signIn = async (id: ProviderId) => {
        setBusy(id);
        setError(null);
        try {
            setError(await signInWith(id));
        } finally {
            setBusy(null);
        }
    };

    return (
        <>
            {PROVIDERS.map(({ id, label, logo }) => (
                <button
                    key={id}
                    type="button"
                    className="btn primary-btn"
                    disabled={busy !== null}
                    onClick={() => signIn(id)}
                    style={{ ...buttonStyle, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.75 : 1 }}
                >
                    {logo}
                    {busy === id ? 'Signing in...' : label}
                </button>
            ))}
            {error && (
                <p role="alert" style={{ margin: '0 0 8px', maxWidth: '320px', fontSize: '0.85rem', color: '#ffb4c1', textAlign: 'center' }}>{error}</p>
            )}
        </>
    );
}
