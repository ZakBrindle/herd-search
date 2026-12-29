import React, { useEffect } from 'react';
import { FaTimes } from 'react-icons/fa';
import { getAvatarUrl } from '../../utils/userUtils';

interface VoteDetail {
    uid: string;
    vote: 'yes' | 'no';
    displayName: string;
    photoURL?: string;
}

interface VoteResultsModalProps {
    content: string;
    votes: VoteDetail[];
    onClose: () => void;
}

const VoteResultsModal: React.FC<VoteResultsModalProps> = ({ content, votes, onClose }) => {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const yesVoters = votes.filter((v) => v.vote === 'yes');
    const noVoters = votes.filter((v) => v.vote === 'no');

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vote-results-title"
            onClick={onClose}
        >
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', width: '92%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 id="vote-results-title" style={{ margin: 0, fontSize: '1.2rem' }}>Vote Results</h3>
                    <button
                        type="button"
                        aria-label="Close vote results"
                        onClick={onClose}
                        style={{
                            background: 'rgba(255,255,255,0.06)',
                            border: 'none',
                            color: 'white',
                            width: '44px',
                            height: '44px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                        }}
                    >
                        <FaTimes size={16} />
                    </button>
                </div>

                <div style={{ textAlign: 'center', marginBottom: '1.25rem', background: 'rgba(255,255,255,0.05)', padding: '10px 12px', borderRadius: '10px' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--secondary)' }}>{content}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {/* YES Column */}
                    <div style={{ background: 'rgba(3, 218, 198, 0.08)', border: '1px solid rgba(3, 218, 198, 0.3)', borderRadius: '10px', padding: '12px' }}>
                        <div style={{ color: 'var(--secondary)', fontWeight: 700, marginBottom: '8px', borderBottom: '1px solid rgba(3, 218, 198, 0.2)', paddingBottom: '4px', fontSize: '0.88rem' }}>
                            Let&apos;s Go! 🔥 ({yesVoters.length})
                        </div>
                        {yesVoters.length === 0 ? (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No votes</div>
                        ) : (
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {yesVoters.map((v) => (
                                    <li key={v.uid} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <img
                                            src={getAvatarUrl(v.photoURL, v.displayName)}
                                            alt={v.displayName}
                                            style={{ width: '24px', height: '24px', borderRadius: '50%', objectFit: 'cover' }}
                                        />
                                        <span>{v.displayName}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* NO Column */}
                    <div style={{ background: 'rgba(207, 102, 121, 0.08)', border: '1px solid rgba(207, 102, 121, 0.3)', borderRadius: '10px', padding: '12px' }}>
                        <div style={{ color: 'var(--error)', fontWeight: 700, marginBottom: '8px', borderBottom: '1px solid rgba(207, 102, 121, 0.2)', paddingBottom: '4px', fontSize: '0.88rem' }}>
                            Pass 👋 ({noVoters.length})
                        </div>
                        {noVoters.length === 0 ? (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No votes</div>
                        ) : (
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {noVoters.map((v) => (
                                    <li key={v.uid} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <img
                                            src={getAvatarUrl(v.photoURL, v.displayName)}
                                            alt={v.displayName}
                                            style={{ width: '24px', height: '24px', borderRadius: '50%', objectFit: 'cover' }}
                                        />
                                        <span>{v.displayName}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                <div className="modal-actions" style={{ marginTop: '1.25rem' }}>
                    <button type="button" className="btn btn-secondary w-full" style={{ minHeight: '44px' }} onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VoteResultsModal;
