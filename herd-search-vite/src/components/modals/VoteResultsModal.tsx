import React from 'react';
import { FaVoteYea } from 'react-icons/fa';
import Avatar from '../Avatar';
import Popup from '../Popup';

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
    const yesVoters = votes.filter((v) => v.vote === 'yes');
    const noVoters = votes.filter((v) => v.vote === 'no');

    return (
        <Popup icon={<FaVoteYea />} title="Vote results" subtitle={content} onClose={onClose}>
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
                                        <Avatar
                                            photoURL={v.photoURL} name={v.displayName}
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
                            Nope 👋 ({noVoters.length})
                        </div>
                        {noVoters.length === 0 ? (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No votes</div>
                        ) : (
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {noVoters.map((v) => (
                                    <li key={v.uid} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <Avatar
                                            photoURL={v.photoURL} name={v.displayName}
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
            </Popup>
    );
};

export default VoteResultsModal;
