import { useState, type FormEvent } from 'react';
import { sendPasswordReset, signInWithEmail } from '../utils/signIn';

const linkStyle = {
    background: 'none', border: 'none', color: 'var(--secondary)', textDecoration: 'underline',
    cursor: 'pointer', fontSize: '0.85rem', minHeight: '44px', padding: '0 6px',
} as const;

export default function EmailSignIn() {
    const [open, setOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    if (!open) {
        return (
            <button type="button" style={linkStyle} onClick={() => setOpen(true)}>
                Sign in with email
            </button>
        );
    }

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setMessage(await signInWithEmail(email, password, creating ? name : null));
        setBusy(false);
    };

    const reset = async () => {
        setBusy(true);
        setMessage(await sendPasswordReset(email));
        setBusy(false);
    };

    return (
        <form onSubmit={submit} style={{ width: '100%', maxWidth: '320px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {creating && (
                <input
                    className="input-field" type="text" aria-label="Your name" placeholder="Your name" autoComplete="name" maxLength={40}
                    required value={name} onChange={(e) => setName(e.target.value)} style={{ margin: 0 }}
                />
            )}
            <input
                className="input-field" type="email" aria-label="Email" placeholder="Email" autoComplete="email"
                required value={email} onChange={(e) => setEmail(e.target.value)} style={{ margin: 0 }}
            />
            <input
                className="input-field" type="password" aria-label="Password" placeholder="Password" required
                autoComplete={creating ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)} style={{ margin: 0 }}
            />
            {message && <p role="alert" style={{ margin: 0, fontSize: '0.85rem', color: '#ffb4c1', textAlign: 'center' }}>{message}</p>}
            <button type="submit" className="btn btn-primary w-full" disabled={busy} style={{ minHeight: '46px' }}>
                {busy ? 'Please wait...' : creating ? 'Create account' : 'Sign in'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button type="button" style={linkStyle} onClick={() => { setCreating(!creating); setMessage(null); }}>
                    {creating ? 'I have an account' : 'Create account'}
                </button>
                {!creating && <button type="button" style={linkStyle} disabled={busy} onClick={reset}>Forgot password?</button>}
            </div>
        </form>
    );
}
