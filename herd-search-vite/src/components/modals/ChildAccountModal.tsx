import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import QRCode from 'react-qr-code';
import type { UserData } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { FLAG_COLORS, flagImage } from '../../kids/flags';
import { apiPost } from '../../utils/apiClient';
import { PUBLIC_ORIGIN } from '../../utils/platform';
import Popup from '../Popup';

type Step = 'explain' | 'code' | 'details' | 'done';
const text = { margin: '0 0 0.9rem', fontSize: '0.92rem', lineHeight: 1.5, color: '#ddd' } as const;
const SITE = 'herd-search.com/kids';

/** The parent's side of adding a child: a code for the child's phone, then a name and flag. With `child`, moves them to a new phone. */
export default function ChildAccountModal({ child, onClose }: { child?: UserData; onClose: () => void }) {
    const [step, setStep] = useState<Step>('explain');
    const [invite, setInvite] = useState<{ inviteId: string; code: string } | null>(null);
    const [name, setName] = useState('');
    const [color, setColor] = useState('yellow');
    const [agreed, setAgreed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const finished = useRef(false);

    // The code is marked as used the moment the child's phone enters it
    useEffect(() => {
        if (!invite) return;
        return onSnapshot(doc(db, 'childInvites', invite.inviteId), (snap) => {
            if (snap.data()?.status === 'entered') setStep('details');
        }, () => { /* the code has run out, which the server says when it is used */ });
    }, [invite]);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try { await work(); } catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.'); } finally { setBusy(false); }
    };
    const getCode = () => run(async () => {
        setInvite(await apiPost<{ inviteId: string; code: string }>('/api/child-accounts', { action: 'createInvite', ...(child ? { childUid: child.uid } : {}) }));
        setStep('code');
    });
    const approve = () => run(async () => {
        await apiPost('/api/child-accounts', { action: 'approve', inviteId: invite!.inviteId, ...(child ? {} : { name, color, agreed }) });
        finished.current = true;
        setStep('done');
    });
    const close = () => {
        if (invite && !finished.current) apiPost('/api/child-accounts', { action: 'cancelInvite', inviteId: invite.inviteId }).catch(() => {});
        onClose();
    };

    const shownName = child?.displayName || name.trim();
    const main = (label: string, onClick: () => void, disabled = false) => (
        <button type="button" className="btn btn-warm w-full" onClick={onClick} disabled={busy || disabled}>
            {busy ? 'One moment…' : label}
        </button>
    );

    return (
        <Popup
            icon="🚩"
            tone="warm"
            title={step === 'done' ? `${shownName} is in your squad` : step === 'details' ? (child ? 'Is this their new phone?' : 'Who is this?') : child ? `Set up ${shownName}'s new phone` : 'Add a child account'}
            onClose={close}
            closeOnBackdrop={false}
        >
                {step === 'explain' && (
                    <>
                        {!child && <p style={text}>Your child gets their own simple version of Herd Search on their phone. They can see the map, your squad and your schedule, and vote. There is no chat, no friends list and nothing to buy. They take up one space in your squad.</p>}
                        <div style={{ ...text, padding: '12px 14px', borderRadius: '12px', background: 'rgba(255, 159, 67, 0.12)', border: '1px solid rgba(255, 159, 67, 0.35)' }}>
                            <strong style={{ color: '#ffc38a' }}>Please read this first</strong><br />
                            Their location only updates while Herd Search is open on their screen. When it is closed, or signal is poor, you see where they were <em>last seen</em>. It does not replace keeping an eye on them, so agree a meeting place too.
                        </div>
                        <p style={text}>Everyone in your squad can see them on the map. They cannot leave or change anything. Only you can remove them.</p>
                        {main('Get a code', getCode)}
                    </>
                )}

                {step === 'code' && invite && (
                    <>
                        <div role="img" aria-label={`QR code that opens ${SITE}`} style={{ width: '150px', boxSizing: 'border-box', margin: '0 auto 0.9rem', padding: '12px', borderRadius: '16px', background: '#fff' }}>
                            <QRCode value={`${PUBLIC_ORIGIN}/kids`} size={126} style={{ display: 'block', width: '100%', height: 'auto' }} />
                        </div>
                        <ol style={{ ...text, paddingLeft: '1.2rem' }}>
                            <li>Scan this with your child's phone camera, or go to <strong>{SITE}</strong></li>
                            <li>On an iPhone, add it to the Home Screen first, so alerts work. The page shows how.</li>
                            <li>Type in this code:</li>
                        </ol>
                        <div aria-label={`Code ${invite.code.split('').join(' ')}`} style={{ textAlign: 'center', fontSize: '2rem', fontWeight: 800, letterSpacing: '3px', padding: '16px 8px', borderRadius: '14px', background: '#fffaf0', color: '#1f1b2e', whiteSpace: 'nowrap' }}>
                            {invite.code.slice(0, 4)}-{invite.code.slice(4)}
                        </div>
                        <p style={{ ...text, margin: '0.9rem 0 0', textAlign: 'center', color: '#aaa', fontSize: '0.84rem' }}>Waiting for your child's phone. Keep this open. The code works once, for 30 minutes.</p>
                    </>
                )}

                {step === 'details' && (
                    <>
                        <p style={text}>A phone has just used your code. {child ? `If it is ${shownName}'s new phone, confirm below. Their old phone will be signed out.` : 'If it is your child\'s, give them a name and a flag for the map.'} If it is not, close this and get a new code.</p>
                        {!child && (
                            <>
                                <input className="input-field" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="First name or nickname" aria-label="First name or nickname" autoComplete="off" />
                                <div role="radiogroup" aria-label="Flag colour" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', margin: '1rem 0' }}>
                                    {Object.keys(FLAG_COLORS).map((c) => (
                                        <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} style={{ padding: 0, background: 'none', cursor: 'pointer', borderRadius: '50%', aspectRatio: '1', border: `4px solid ${color === c ? FLAG_COLORS[c] : 'transparent'}` }}>
                                            <img src={flagImage(c)} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', display: 'block' }} />
                                        </button>
                                    ))}
                                </div>
                                <label style={{ ...text, display: 'flex', gap: '10px', alignItems: 'flex-start', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: '22px', height: '22px', flexShrink: 0, accentColor: '#ffd93d' }} />
                                    <span>I am their parent or guardian. I agree to their location being shared with my squad, and I have told them about it. See the <a href="/privacypolicy#children" target="_blank" rel="noreferrer" style={{ color: '#ffd93d' }}>privacy policy</a>.</span>
                                </label>
                            </>
                        )}
                        {main(child ? 'Yes, move to this phone' : `Add ${shownName || 'my child'}`, approve, !child && (!shownName || !agreed))}
                    </>
                )}

                {step === 'done' && (
                    <>
                        <p style={text}>Now finish on your child's phone together:</p>
                        <ol style={{ ...text, paddingLeft: '1.2rem' }}>
                            <li>Read the short page about who can see them.</li>
                            <li>Allow location when the phone asks.</li>
                            <li>Turn on alerts, so you can call them back.</li>
                        </ol>
                        <p style={text}>To call them back, tap {shownName} on the map or in your squad, then "Tell them to come back".</p>
                        {main('Done', onClose)}
                    </>
                )}
                {error && <p role="alert" style={{ margin: '0.9rem 0 0', color: '#ff8a80', fontSize: '0.9rem' }}>{error}</p>}
        </Popup>
    );
}
