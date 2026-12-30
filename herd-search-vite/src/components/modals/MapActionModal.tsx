import React, { useState } from 'react';
import ShareTentToggle from '../ShareTentToggle';
import Popup from '../Popup';
import { FaCampground, FaTrash, FaMapMarkerAlt, FaVoteYea } from 'react-icons/fa';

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

    const sortedAreas = [...areas].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <Popup
            icon={mode === 'tent' ? <FaCampground /> : <FaVoteYea />}
            tone={mode === 'tent' ? 'warm' : undefined}
            title={mode === 'tent' ? (justSaved ? 'Tent pin saved' : 'My tent pin') : 'Vote we go'}
            subtitle={mode === 'tent'
                ? 'Find your way back at 3 AM. Only you can see it unless you share it.'
                : 'Pick a place. Your squad gets 15 minutes to vote.'}
            onClose={onClose}
            busy={busy}
        >
                {mode === 'tent' && (
                    <div>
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

                        <div className="popup-stack">
                            {canDropHere && onDropTentHere && (
                                <button
                                    type="button"
                                    className="btn btn-warm"
                                    disabled={busy}
                                    onClick={async () => {
                                        setBusy(true);
                                        try {
                                            await onDropTentHere();
                                        } finally {
                                            setBusy(false);
                                        }
                                    }}
                                >
                                    Put my tent where I am now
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
                                >
                                    {hasTentPin ? 'Move it on the map' : 'Place it on the map'}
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
                                >
                                    <FaTrash size={13} /> Remove tent pin
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {mode === 'vote' && (
                        <div className="popup-list">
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
                                        className="popup-row"
                                    >
                                        <FaMapMarkerAlt size={14} aria-hidden="true" />
                                        <span className="grow">{area.name}</span>
                                    </button>
                                ))
                            )}
                        </div>
                )}
        </Popup>
    );
};

export default MapActionModal;
