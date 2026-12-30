import { useEffect, useState, type FormEvent } from 'react';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from '../firebase';
import { publicPost } from '../utils/apiClient';
import { getPushEnvironment } from '../utils/notifications';

interface Waiting { inviteId: string; secret: string; parentName: string }
const STORE = 'herd_child_waiting';
const saved = (): Waiting | null => { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; } };

/** The first screen on a child's phone, written for the parent holding it. */
export default function ActivateChild() {
    const [code, setCode] = useState('');
    const [waiting, setWaiting] = useState<Waiting | null>(saved);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { requiresHomeScreenInstall } = getPushEnvironment();

    const wait = (next: Waiting | null) => {
        if (next) localStorage.setItem(STORE, JSON.stringify(next)); else localStorage.removeItem(STORE);
        setWaiting(next);
    };

    // Ask every few seconds whether the parent has finished on their phone
    useEffect(() => {
        if (!waiting) return;
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;
        const check = async () => {
            try {
                const answer = await publicPost<{ status: string; token?: string }>('/api/child-accounts', { action: 'checkCode', inviteId: waiting.inviteId, secret: waiting.secret });
                if (stopped) return;
                if (answer.status === 'accepted' && answer.token) {
                    await signInWithCustomToken(auth, answer.token);
                    localStorage.removeItem(STORE);
                    return;
                }
                if (answer.status === 'ended') {
                    setError('That code has ended. Get a new one on the parent\'s phone.');
                    wait(null);
                    return;
                }
            } catch (err) {
                console.warn('Could not check the code yet:', err); // weak signal: try again
            }
            if (!stopped) timer = setTimeout(check, 3000);
        };
        check();
        return () => { stopped = true; clearTimeout(timer); };
    }, [waiting]);

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            wait(await publicPost<Waiting>('/api/child-accounts', { action: 'enterCode', code }));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'That did not work. Please try again.');
        } finally {
            setBusy(false);
        }
    };
    const letters = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

    return (
        <main className="kids-page">
            <img src="/logo-kids.png" alt="" className="kids-logo" />
            <h1>Herd Search <span>Kids</span></h1>
            {waiting ? (
                <section className="kids-card" aria-live="polite">
                    <h2>Nearly there</h2>
                    <p>Now look at {waiting.parentName}'s phone. Choose a name and a flag there, and this phone will carry on by itself.</p>
                    <div className="kids-dots" aria-hidden="true"><i /><i /><i /></div>
                    <button type="button" className="kids-link" onClick={() => wait(null)}>Use a different code</button>
                </section>
            ) : (
                <>
                    <section className="kids-card">
                        <h2>Activate Child Account</h2>
                        <p>A parent or guardian needs to do this part.</p>
                        {requiresHomeScreenInstall && (
                            <div className="kids-note">
                                <strong>On this iPhone or iPad, do this first</strong>
                                Tap the Share button in Safari, then <b>Add to Home Screen</b>. Open Herd Kids from there and carry on. Without this, "come back" alerts cannot reach this phone.
                            </div>
                        )}
                        <ol>
                            <li>On <b>your own phone</b>, open Herd Search. You need to lead a squad with a free space.</li>
                            <li>Tap <b>Invite to Squad</b>, then <b>Invite Child Account</b>.</li>
                            <li>Type the code it shows you here.</li>
                        </ol>
                        <form onSubmit={submit}>
                            <input
                                className="kids-code" aria-label="Code from the parent's phone" placeholder="ABCD-EFGH" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                                value={letters.length > 4 ? `${letters.slice(0, 4)}-${letters.slice(4)}` : letters}
                                onChange={(e) => setCode(e.target.value)}
                            />
                            <button className="kids-button" disabled={busy || letters.length !== 8}>{busy ? 'Checking…' : 'Activate'}</button>
                        </form>
                        {error && <p role="alert" className="kids-error">{error}</p>}
                    </section>
                    <p className="kids-small">Not a parent or a child? <a href="/">Go to the main Herd Search</a> · <a href="/privacypolicy#children">Privacy</a></p>
                </>
            )}
        </main>
    );
}
