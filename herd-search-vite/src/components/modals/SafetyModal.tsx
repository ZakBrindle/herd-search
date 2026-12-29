import { useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import { apiPost } from '../../utils/apiClient';
import { REPORT_REASONS } from '../../constants/reportReasons';

export interface SafetyTarget {
    uid: string;
    name: string;
    /** Set when reporting one chat message rather than the person */
    message?: { id: string; squadId: string; content: string };
}

interface SafetyModalProps {
    target: SafetyTarget;
    initialView: 'report' | 'block';
    /** They share a squad with you, and whether you lead it */
    sharedSquad: 'none' | 'leader' | 'member';
    alreadyBlocked?: boolean;
    onClose: () => void;
    onDone: (message: string) => void;
}

export default function SafetyModal({ target, initialView, sharedSquad, alreadyBlocked = false, onClose, onDone }: SafetyModalProps) {
    const [view, setView] = useState(initialView);
    const [reason, setReason] = useState('');
    const [details, setDetails] = useState('');
    const [alsoBlock, setAlsoBlock] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const squadNote = sharedSquad === 'leader'
        ? `${target.name} will be removed from your squad.`
        : sharedSquad === 'member'
            ? 'You are in the same squad, so you will leave it. If you would rather stay, ask your squad leader to remove them.'
            : '';

    const run = async (work: () => Promise<string>) => {
        setBusy(true);
        setError('');
        try {
            onDone(await work());
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
            setBusy(false);
        }
    };

    const block = async () => {
        await apiPost('/api/squad-actions', { action: 'blockUser', targetUid: target.uid });
    };

    const sendReport = () => run(async () => {
        await apiPost('/api/squad-actions', {
            action: 'reportUser',
            reason,
            details,
            ...(target.message ? { squadId: target.message.squadId, messageId: target.message.id } : { targetUid: target.uid }),
        });
        if (!alsoBlock) return 'Report sent. Thank you, we will look into it.';
        try {
            await block();
        } catch (e) {
            console.error(e);
            return `Report sent, but ${target.name} could not be blocked. Please try blocking them again.`;
        }
        return `Report sent and ${target.name} blocked.`;
    });

    const title = view === 'block' ? `Block ${target.name}?` : target.message ? 'Report message' : `Report ${target.name}`;

    return (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={() => !busy && onClose()}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ position: 'relative', textAlign: 'left', maxHeight: '90vh', overflowY: 'auto' }}>
                <button
                    type="button"
                    aria-label="Close"
                    disabled={busy}
                    onClick={onClose}
                    style={{ position: 'absolute', top: 6, right: 6, width: 44, height: 44, background: 'none', border: 'none', color: '#aaa', fontSize: '1.2rem', cursor: 'pointer' }}
                >
                    <FaTimes />
                </button>
                <h3 style={{ margin: '0 40px 1rem 0' }}>{title}</h3>

                {view === 'block' ? (
                    <>
                        <ul style={{ paddingLeft: '1.2rem', color: '#ccc', lineHeight: 1.6, marginTop: 0 }}>
                            <li>You will no longer be friends or see each other's location.</li>
                            <li>They cannot send you requests or join your squad.</li>
                            <li>They are not told that you blocked them.</li>
                        </ul>
                        {squadNote && <p style={{ color: '#ffb74d' }}>{squadNote}</p>}
                        <p style={{ color: '#888', fontSize: '0.85rem' }}>You can unblock people in Profile. Unblocking does not make you friends again.</p>
                    </>
                ) : (
                    <>
                        {target.message && (
                            <p style={{ color: '#aaa', fontStyle: 'italic', background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: 10, maxHeight: 90, overflowY: 'auto', wordBreak: 'break-word' }}>
                                {target.name}: "{target.message.content}"
                            </p>
                        )}
                        <fieldset style={{ border: 'none', padding: 0, margin: '0 0 1rem' }}>
                            <legend style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: 6 }}>What is wrong?</legend>
                            {Object.entries(REPORT_REASONS).map(([id, label]) => (
                                <label key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, cursor: 'pointer' }}>
                                    <input type="radio" name="report-reason" value={id} checked={reason === id} onChange={() => setReason(id)} />
                                    {label}
                                </label>
                            ))}
                        </fieldset>
                        <textarea
                            className="input-field"
                            aria-label="More details (optional)"
                            placeholder="More details (optional)"
                            rows={3}
                            maxLength={1000}
                            value={details}
                            onChange={(e) => setDetails(e.target.value)}
                            style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' }}
                        />
                        {!alreadyBlocked && (
                            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, cursor: 'pointer' }}>
                                <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
                                Also block {target.name}
                            </label>
                        )}
                        {alsoBlock && squadNote && <p style={{ color: '#ffb74d', marginTop: 0 }}>{squadNote}</p>}
                        <p style={{ color: '#888', fontSize: '0.85rem' }}>Herd Search will see your name, this report{target.message ? ' and the message' : ''}. {target.name} is not told who reported them.</p>
                    </>
                )}

                {error && <p role="alert" style={{ color: '#ff6b7a' }}>{error}</p>}
                <div style={{ display: 'flex', gap: 10, marginTop: '1rem' }}>
                    <button type="button" className="btn btn-secondary" style={{ flex: 1, minHeight: 44 }} disabled={busy} onClick={onClose}>Cancel</button>
                    {view === 'block' ? (
                        <button type="button" className="btn btn-danger" style={{ flex: 1, minHeight: 44 }} disabled={busy} onClick={() => run(async () => { await block(); return `${target.name} is blocked.`; })}>
                            {busy ? 'Blocking...' : 'Block'}
                        </button>
                    ) : (
                        <button type="button" className="btn btn-primary" style={{ flex: 1, minHeight: 44, opacity: reason ? 1 : 0.5 }} disabled={busy || !reason} onClick={sendReport}>
                            {busy ? 'Sending...' : 'Send report'}
                        </button>
                    )}
                </div>
                {view === 'block' && (
                    <button type="button" onClick={() => setView('report')} disabled={busy} style={{ width: '100%', minHeight: 44, marginTop: 8, background: 'none', border: 'none', color: 'var(--secondary)', cursor: 'pointer' }}>
                        Report {target.name} instead
                    </button>
                )}
            </div>
        </div>
    );
}
