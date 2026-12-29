import { useState } from 'react';
import { apiPost } from '../utils/apiClient';

export interface BlockedPerson {
    blocked: string;
    blockedName: string;
}

export default function BlockedPeople({ people, onMessage }: { people: BlockedPerson[]; onMessage: (message: string) => void }) {
    const [busyUid, setBusyUid] = useState<string | null>(null);

    const unblock = async (person: BlockedPerson) => {
        setBusyUid(person.blocked);
        try {
            await apiPost('/api/squad-actions', { action: 'unblockUser', targetUid: person.blocked });
            onMessage(`${person.blockedName} is unblocked.`);
        } catch (e) {
            console.error(e);
            onMessage('Could not unblock them. Please try again.');
        } finally {
            setBusyUid(null);
        }
    };

    return (
        <details style={{ marginBottom: '1rem', textAlign: 'left' }}>
            <summary className="btn btn-secondary w-full" style={{ display: 'flex', justifyContent: 'center', gap: '8px', listStyle: 'none', boxSizing: 'border-box' }}>
                <span>🚫</span> Blocked People{people.length > 0 ? ` (${people.length})` : ''}
            </summary>
            {people.length === 0 ? (
                <p style={{ color: '#888', fontSize: '0.9rem' }}>You have not blocked anyone. To block or report someone, open their profile, their request or one of their chat messages.</p>
            ) : people.map((person) => (
                <div key={person.blocked} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 52 }}>
                    <span style={{ overflowWrap: 'anywhere' }}>{person.blockedName}</span>
                    <button type="button" className="btn btn-secondary" style={{ minHeight: 44 }} disabled={busyUid === person.blocked} onClick={() => unblock(person)}>
                        {busyUid === person.blocked ? 'Unblocking...' : 'Unblock'}
                    </button>
                </div>
            ))}
        </details>
    );
}
