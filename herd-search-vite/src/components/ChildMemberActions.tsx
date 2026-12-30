import { useState } from 'react';
import type { UserData } from '../contexts/AuthContext';
import { apiPost } from '../utils/apiClient';
import { formatRelativeTime } from '../utils/mapGeometry';

interface Props {
    child: UserData;
    isParent: boolean;
    onMessage: (message: string) => void;
    onNewPhone: () => void;
    onRemove: () => void;
}

/** What a squad member sees for a child. Only their own parent gets the buttons. */
export default function ChildMemberActions({ child, isParent, onMessage, onNewPhone, onRemove }: Props) {
    const [busy, setBusy] = useState(false);
    const name = child.displayName || 'Your child';
    const isOld = Date.now() - (child.lastUpdate || 0) > 10 * 60 * 1000;

    const callBack = async () => {
        setBusy(true);
        try {
            const { area, notified } = await apiPost<{ area: string | null; notified: boolean }>('/api/child-accounts', { action: 'comeBack', childUid: child.uid });
            onMessage(notified
                ? `${name}'s phone has been told to come to you${area ? ` at ${area}` : ''}.`
                : `${name} will see your message when they next look at Herd Search. Alerts are not on for their phone, so go and find them if you are worried.`);
        } catch (err) {
            onMessage(err instanceof Error ? err.message : 'Could not send that. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div style={{ margin: '0.75rem 0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {isOld && (
                <p style={{ margin: 0, padding: '10px 12px', borderRadius: '10px', background: 'rgba(255, 159, 67, 0.12)', color: '#ffc38a', fontSize: '0.82rem', lineHeight: 1.4 }}>
                    {child.lastUpdate ? `This is where ${name} was ${formatRelativeTime(child.lastUpdate)}, not where they are now.` : `${name} has not shared a location yet.`} It only updates while Herd Search is open on their screen.
                </p>
            )}
            {isParent && (
                <>
                    <button type="button" className="btn w-full" disabled={busy} onClick={callBack} style={{ background: '#ffd93d', color: '#1f1b2e', border: 'none', borderRadius: '12px', padding: '14px', fontSize: '1rem', fontWeight: 800 }}>
                        📣 {busy ? 'Sending…' : 'Tell them to come back'}
                    </button>
                    <button type="button" className="btn w-full" onClick={onNewPhone} style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid #444', borderRadius: '12px', padding: '12px', fontSize: '0.9rem' }}>
                        Set up on a different phone
                    </button>
                    <button type="button" className="btn btn-danger w-full" onClick={onRemove}>Remove child account</button>
                </>
            )}
        </div>
    );
}
