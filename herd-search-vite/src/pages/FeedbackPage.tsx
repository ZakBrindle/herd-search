import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, type DocumentData } from 'firebase/firestore';
import { FaStar, FaChevronLeft } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';

export default function FeedbackPage() {
    const [feedback, setFeedback] = useState<DocumentData[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        const q = query(collection(db, 'feedback'), orderBy('timestamp', 'desc'), limit(200));
        const unsub = onSnapshot(
            q,
            (snap) => {
                setFeedback(snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
                setErrorMsg(null);
                setLoading(false);
            },
            (err) => {
                console.error('Feedback listener error:', err);
                setErrorMsg('Unable to load feedback logs. Admin permissions are required.');
                setLoading(false);
            }
        );
        return () => unsub();
    }, []);

    const formatDate = (ts: number) => new Date(ts).toLocaleString();

    return (
        <div className="app-container" style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', color: 'white' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '2rem' }}>
                <button
                    type="button"
                    aria-label="Back to app"
                    onClick={() => navigate('/')}
                    className="icon-button"
                    style={{ width: '44px', height: '44px', border: 'none', cursor: 'pointer', fontSize: '1.1rem' }}
                >
                    <FaChevronLeft />
                </button>
                <h1 style={{ margin: 0, fontSize: '1.5rem' }}>User Feedback Logs</h1>
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', marginTop: '50px', color: 'var(--text-muted)' }}>Loading feedback...</div>
            ) : errorMsg ? (
                <div role="alert" style={{ padding: '1rem', borderRadius: '10px', border: '1px solid var(--error)', color: '#ffb4c1', textAlign: 'center' }}>
                    {errorMsg}
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {feedback.length === 0 ? (
                        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No feedback logged yet.</div>
                    ) : (
                        feedback.map((item) => (
                            <div
                                key={item.id}
                                className="card"
                                style={{
                                    padding: '15px',
                                    background: 'var(--bg-card)',
                                    borderLeft: `4px solid ${item.rating <= 3 ? 'var(--error)' : 'var(--secondary)'}`,
                                    display: 'block',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                                    <div>
                                        <div style={{ fontWeight: 'bold', fontSize: '1.05rem' }}>{item.displayName || 'Anonymous'}</div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            {item.tier?.toUpperCase() || 'FREE'} • {item.weekKey}
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '2px' }} aria-label={`${item.rating} out of 5 stars`}>
                                        {[1, 2, 3, 4, 5].map((s) => (
                                            <FaStar key={s} size={14} color={s <= item.rating ? '#FFD700' : '#444'} />
                                        ))}
                                    </div>
                                </div>

                                {item.note && (
                                    <div
                                        style={{
                                            padding: '10px',
                                            background: 'rgba(0,0,0,0.25)',
                                            borderRadius: '8px',
                                            fontSize: '0.9rem',
                                            marginBottom: '10px',
                                            fontStyle: 'italic',
                                        }}
                                    >
                                        &ldquo;{item.note}&rdquo;
                                    </div>
                                )}

                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                                    {item.timestamp ? formatDate(item.timestamp) : 'Unknown date'}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
