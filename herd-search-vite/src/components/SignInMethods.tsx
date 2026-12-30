import { useState } from 'react';
import type { User } from 'firebase/auth';
import { FaApple, FaGoogle } from 'react-icons/fa';
import { canConnect, connectProvider, usesProvider, type ProviderId } from '../utils/signIn';

const PROVIDERS: { id: ProviderId; name: string; icon: React.ReactNode }[] = [
    { id: 'google.com', name: 'Google', icon: <FaGoogle aria-hidden="true" /> },
    { id: 'apple.com', name: 'Apple', icon: <FaApple size={18} aria-hidden="true" /> },
];

/** Lets someone open the same account with Google or Apple, so they never end up with two. */
export default function SignInMethods({ user, onMessage }: { user: User; onMessage: (message: string) => void }) {
    const [busy, setBusy] = useState<ProviderId | null>(null);

    const connect = async (id: ProviderId, name: string) => {
        setBusy(id);
        const error = await connectProvider(user, id);
        setBusy(null);
        if (error) onMessage(error);
        else if (usesProvider(user, id)) onMessage(`${name} is connected. You can use it to sign in to this account.`);
    };

    return (
        <details style={{ marginBottom: '1rem', textAlign: 'left' }}>
            <summary className="btn btn-secondary w-full" style={{ display: 'flex', justifyContent: 'center', gap: '8px', listStyle: 'none', boxSizing: 'border-box' }}>
                <span>🔑</span> Ways to Sign In
            </summary>
            <p style={{ color: '#888', fontSize: '0.9rem' }}>Connect both, and either one opens this account.</p>
            {PROVIDERS.map(({ id, name, icon }) => {
                const connected = usesProvider(user, id);
                return (
                    <div key={id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 52 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{icon} {name}</span>
                        {connected ? (
                            <span style={{ color: 'var(--secondary)' }}>Connected</span>
                        ) : canConnect(id) ? (
                            <button type="button" className="btn btn-secondary" style={{ minHeight: 44 }} disabled={busy !== null} onClick={() => connect(id, name)}>
                                {busy === id ? 'Connecting...' : 'Connect'}
                            </button>
                        ) : (
                            <span style={{ color: '#888', fontSize: '0.85rem', textAlign: 'right' }}>Connect it at herd-search.com</span>
                        )}
                    </div>
                );
            })}
            {user.email?.endsWith('@privaterelay.appleid.com') && (
                <p style={{ color: '#888', fontSize: '0.9rem' }}>
                    Your email address is hidden by Apple, so friends cannot find you by email. Share your code or invite link instead.
                </p>
            )}
        </details>
    );
}
