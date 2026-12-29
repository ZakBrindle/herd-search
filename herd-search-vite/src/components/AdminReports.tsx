import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { apiPost } from '../utils/apiClient';
import { REPORT_REASONS } from '../constants/reportReasons';

interface Report {
    id: string;
    reporterName: string;
    reporterUid: string;
    reportedName: string;
    reportedUid: string;
    reason: string;
    details: string;
    messageId?: string;
    messageContent?: string;
    status: 'open' | 'closed';
    outcome?: 'reviewed' | 'message_removed';
    createdAt: number;
}

export default function AdminReports() {
    const [reports, setReports] = useState<Report[] | null>(null);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);

    useEffect(() => onSnapshot(
        query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => setReports(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Report)),
        (err) => {
            console.error('Reports listener error:', err);
            setError('Reports could not be loaded.');
        }
    ), []);

    const resolve = async (report: Report, removeMessage: boolean) => {
        if (removeMessage && !confirm('Remove this message from the squad chat for everyone?')) return;
        setBusyId(report.id);
        setError('');
        try {
            await apiPost('/api/squad-actions', { action: 'resolveReport', reportId: report.id, removeMessage });
        } catch (e) {
            setError(e instanceof Error ? e.message : 'That did not work. Please try again.');
        } finally {
            setBusyId(null);
        }
    };

    const open = (reports || []).filter((r) => r.status === 'open');
    const closed = (reports || []).filter((r) => r.status !== 'open');

    return (
        <div style={{ padding: '1rem', overflowY: 'auto', flex: 1, color: '#fff' }}>
            {error && <p role="alert" style={{ color: '#ff6b7a' }}>{error}</p>}
            {!reports && !error && <p style={{ color: '#888' }}>Loading reports...</p>}
            {reports && open.length === 0 && <p style={{ color: '#888' }}>No open reports.</p>}
            {[...open, ...closed].map((r) => (
                <div key={r.id} className="card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, marginBottom: 12, opacity: r.status === 'open' ? 1 : 0.6, borderLeft: `4px solid ${r.status === 'open' ? '#ff6b7a' : '#555'}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                        <strong>{REPORT_REASONS[r.reason] || r.reason}</strong>
                        <span style={{ color: '#aaa', fontSize: '0.8rem' }}>{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                    <div style={{ fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
                        <div>About: {r.reportedName} <span style={{ color: '#888' }}>({r.reportedUid})</span></div>
                        <div>From: {r.reporterName} <span style={{ color: '#888' }}>({r.reporterUid})</span></div>
                        {r.messageId && <p style={{ background: 'rgba(255,255,255,0.05)', padding: 8, borderRadius: 6, margin: '8px 0 0' }}>"{r.messageContent}"</p>}
                        {r.details && <p style={{ margin: '8px 0 0' }}>{r.details}</p>}
                    </div>
                    {r.status === 'open' ? (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-secondary" style={{ minHeight: 44 }} disabled={busyId === r.id} onClick={() => resolve(r, false)}>Mark as dealt with</button>
                            {r.messageId && <button type="button" className="btn btn-danger" style={{ minHeight: 44 }} disabled={busyId === r.id} onClick={() => resolve(r, true)}>Remove message</button>}
                        </div>
                    ) : (
                        <span style={{ color: '#aaa', fontSize: '0.8rem' }}>{r.outcome === 'message_removed' ? 'Message removed' : 'Dealt with'}</span>
                    )}
                </div>
            ))}
        </div>
    );
}
