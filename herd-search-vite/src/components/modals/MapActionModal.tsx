import React, { useEffect, useState } from 'react';
import ShareTentToggle from '../ShareTentToggle';
import { FaTimes, FaTrash, FaMapMarkerAlt } from 'react-icons/fa';

interface AreaOption {
    id: string;
    name: string;
}

interface MapActionModalProps {
    mode: 'tent' | 'vote';
    hasTentPin?: boolean;
    canDropHere?: boolean;
    justSaved?: boolean;
    tentShared?: boolean;
    onShareTent?: (shared: boolean) => Promise<void>;
    areas?: AreaOption[];
    onClose: () => void;
    onStartMoveTent?: () => void;
    onDropTentHere?: () => Promise<void>;
    onClearTent?: () => Promise<void>;
    onSelectVoteArea?: (areaId: string) => void;
}

const MapActionModal: React.FC<MapActionModalProps> = ({
    mode,
    hasTentPin,
    canDropHere,
    justSaved,
    tentShared = false,
    onShareTent,
    areas = [],
    onClose,
    onStartMoveTent,
    onDropTentHere,
    onClearTent,
    onSelectVoteArea,
}) => {
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !busy) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [busy, onClose]);

    const sortedAreas = [...areas].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={mode === 'tent' ? 'My Tent Pin' : 'Vote We Go'}
            onClick={() => !busy && onClose()}
        >
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: '400px', position: 'relative', padding: '1.5rem' }}
            >
                <button
                    type="button"
                    aria-label="Close"
                    onClick={onClose}
                    disabled={busy}
                    style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(255,255,255,0.06)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                    }}
                >
                    <FaTimes size={16} />
                </button>

                {mode === 'tent' && (
                    <div>
                        <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.3rem', color: '#ffb74d' }}>
                            ⛺ {justSaved ? 'Tent Pin Saved' : 'My Tent Pin'}
                        </h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                            Save your tent or camper spot so you can always find your way back at 3 AM. Only you can see it unless you share it.
                        </p>

                        {onShareTent && (
                            <div style={{ marginBottom: '1.25rem' }}>
                                <ShareTentToggle
                                    on={tentShared}
                                    disabled={busy}
                                    onChange={async (on) => {
                                        setBusy(true);
                                        try { await onShareTent(on); } finally { setBusy(false); }
                                    }}
                                />
                            </div>
                        )}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {canDropHere && onDropTentHere && (
                                <button
                                    type="button"
                                    className="btn btn-primary w-full"
                                    disabled={busy}
                                    onClick={async () => {
                                        setBusy(true);
                                        try {
                                            await onDropTentHere();
                                        } finally {
                                            setBusy(false);
                                        }
                                    }}
                                    style={{ minHeight: '46px', background: '#ffb74d', color: '#000', fontWeight: 700 }}
                                >
                                    Drop Tent Pin at My Current Location
                                </button>
                            )}

                            {onStartMoveTent && (
                                <button
                                    type="button"
                                    className="btn btn-secondary w-full"
                                    disabled={busy}
                                    onClick={() => {
                                        onClose();
                                        onStartMoveTent();
                                    }}
                                    style={{ minHeight: '44px' }}
                                >
                                    {hasTentPin ? 'Tap Map to Move Tent Pin' : 'Tap Map to Place Tent Pin'}
                                </button>
                            )}

                            {hasTentPin && onClearTent && (
                                <button
                                    type="button"
                                    className="btn btn-danger w-full"
                                    disabled={busy}
                                    onClick={async () => {
                                        setBusy(true);
                                        try {
                                            await onClearTent();
                                            onClose();
                                        } finally {
                                            setBusy(false);
                                        }
                                    }}
                                    style={{ minHeight: '44px' }}
                                >
                                    <FaTrash size={13} /> Remove Tent Pin
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {mode === 'vote' && (
                    <div>
                        <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.3rem', color: 'var(--primary)' }}>
                            🗳️ Vote We Go
                        </h3>
                        <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                            Pick a stage or area to start a 15-minute Squad Vote:
                        </p>

                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.5rem',
                                maxHeight: '50vh',
                                overflowY: 'auto',
                                paddingRight: '4px',
                            }}
                        >
                            {sortedAreas.length === 0 ? (
                                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                                    No festival areas loaded yet.
                                </p>
                            ) : (
                                sortedAreas.map((area) => (
                                    <button
                                        key={area.id}
                                        type="button"
                                        onClick={() => {
                                            onSelectVoteArea?.(area.id);
                                            onClose();
                                        }}
                                        className="btn btn-secondary w-full"
                                        style={{
                                            minHeight: '44px',
                                            justifyContent: 'flex-start',
                                            padding: '10px 14px',
                                            background: 'rgba(255,255,255,0.04)',
                                        }}
                                    >
                                        <FaMapMarkerAlt color="var(--secondary)" size={14} />
                                        <span>{area.name}</span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MapActionModal;
