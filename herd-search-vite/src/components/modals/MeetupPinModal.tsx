import React, { useEffect, useState } from 'react';
import { FaTimes, FaMapPin, FaTrash, FaCheck } from 'react-icons/fa';
import type { SquadMeetupPin } from '../../utils/mapGeometry';

interface MeetupPinModalProps {
    mode: 'create' | 'view' | 'tent';
    existingPin?: SquadMeetupPin | null;
    currentUid: string;
    isSquadLeader: boolean;
    hasTentPin?: boolean;
    onClose: () => void;
    onSaveMeetup?: (note: string, meetTime: string) => Promise<void>;
    onRsvpMeetup?: () => Promise<void>;
    onClearMeetup?: () => Promise<void>;
    onStartMoveTent?: () => void;
    onDropTentHere?: () => Promise<void>;
    onClearTent?: () => Promise<void>;
    canDropHere?: boolean;
}

const MeetupPinModal: React.FC<MeetupPinModalProps> = ({
    mode,
    existingPin,
    currentUid,
    isSquadLeader,
    hasTentPin,
    onClose,
    onSaveMeetup,
    onRsvpMeetup,
    onClearMeetup,
    onStartMoveTent,
    onDropTentHere,
    onClearTent,
    canDropHere,
}) => {
    const [note, setNote] = useState(existingPin?.note || '');
    const [meetTime, setMeetTime] = useState(existingPin?.meetTime || '');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !saving) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [saving, onClose]);

    const rsvpEntries = Object.entries(existingPin?.rsvps || {});
    const hasRsvped = Boolean(existingPin?.rsvps?.[currentUid]);
    const canClearMeetup = Boolean(existingPin && (existingPin.createdByUid === currentUid || isSquadLeader));

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!onSaveMeetup || !note.trim() || saving) return;
        setSaving(true);
        try {
            await onSaveMeetup(note.trim().slice(0, 80), meetTime.trim().slice(0, 10));
            onClose();
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={mode === 'tent' ? 'My Tent Pin' : 'Squad Meetup Pin'}
            onClick={() => !saving && onClose()}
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
                    disabled={saving}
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
                            ⛺ My Private Tent Pin
                        </h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                            Only visible to you. Save your tent or camper spot so you can always find your way back at 3 AM.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {canDropHere && onDropTentHere && (
                                <button
                                    type="button"
                                    className="btn btn-primary w-full"
                                    disabled={saving}
                                    onClick={async () => {
                                        setSaving(true);
                                        try {
                                            await onDropTentHere();
                                            onClose();
                                        } finally {
                                            setSaving(false);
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
                                    disabled={saving}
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
                                    disabled={saving}
                                    onClick={async () => {
                                        setSaving(true);
                                        try {
                                            await onClearTent();
                                            onClose();
                                        } finally {
                                            setSaving(false);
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

                {mode === 'create' && (
                    <form onSubmit={handleCreateSubmit}>
                        <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.3rem', color: 'var(--secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <FaMapPin /> Drop Squad Meetup Pin
                        </h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                            Visible to everyone in your squad and sends them a quick alert.
                        </p>

                        <label htmlFor="meetup-note-input" style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.35rem', color: 'var(--text-muted)' }}>
                            Where / What?
                        </label>
                        <input
                            id="meetup-note-input"
                            type="text"
                            className="input-field"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="e.g. Left speaker at Main Stage"
                            maxLength={80}
                            required
                        />

                        <label htmlFor="meetup-time-input" style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.35rem', color: 'var(--text-muted)' }}>
                            Meetup Time (optional)
                        </label>
                        <input
                            id="meetup-time-input"
                            type="time"
                            className="input-field"
                            value={meetTime}
                            onChange={(e) => setMeetTime(e.target.value)}
                        />

                        <button
                            type="submit"
                            className="btn btn-primary w-full"
                            disabled={saving || !note.trim()}
                            style={{
                                minHeight: '46px',
                                background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                color: '#000',
                                fontWeight: 700,
                            }}
                        >
                            {saving ? 'Dropping Pin...' : 'Drop Meetup Pin & Notify Squad'}
                        </button>
                    </form>
                )}

                {mode === 'view' && existingPin && (
                    <div>
                        <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.3rem', color: 'var(--secondary)' }}>
                            📌 Squad Meetup Pin
                        </h3>
                        <p style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                            Dropped by <strong>{existingPin.createdByName}</strong>
                            {existingPin.meetTime ? ` • Meet at ${existingPin.meetTime}` : ''}
                        </p>

                        <div
                            style={{
                                background: 'rgba(3,218,198,0.1)',
                                border: '1px solid rgba(3,218,198,0.35)',
                                borderRadius: '10px',
                                padding: '0.9rem 1rem',
                                marginBottom: '1rem',
                                fontSize: '1rem',
                                fontWeight: 600,
                                color: '#fff',
                            }}
                        >
                            {existingPin.note}
                        </div>

                        <div style={{ marginBottom: '1.25rem' }}>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: 700 }}>
                                HEADING THERE ({rsvpEntries.length})
                            </div>
                            {rsvpEntries.length === 0 ? (
                                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                    No one has RSVP&apos;d yet
                                </p>
                            ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {rsvpEntries.map(([uid, name]) => (
                                        <span
                                            key={uid}
                                            style={{
                                                background: 'rgba(255,255,255,0.08)',
                                                padding: '4px 10px',
                                                borderRadius: '999px',
                                                fontSize: '0.82rem',
                                                color: '#fff',
                                            }}
                                        >
                                            🏃 {name}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            {onRsvpMeetup && (
                                <button
                                    type="button"
                                    className="btn btn-primary w-full"
                                    disabled={saving}
                                    onClick={async () => {
                                        setSaving(true);
                                        try {
                                            await onRsvpMeetup();
                                        } finally {
                                            setSaving(false);
                                        }
                                    }}
                                    style={{
                                        minHeight: '46px',
                                        background: hasRsvped ? 'rgba(3,218,198,0.18)' : 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                        color: hasRsvped ? 'var(--secondary)' : '#000',
                                        border: hasRsvped ? '1px solid var(--secondary)' : 'none',
                                        fontWeight: 700,
                                    }}
                                >
                                    {hasRsvped ? (
                                        <>
                                            <FaCheck /> Heading There (Tap to Undo)
                                        </>
                                    ) : (
                                        "I'm Heading There! 🏃"
                                    )}
                                </button>
                            )}

                            {canClearMeetup && onClearMeetup && (
                                <button
                                    type="button"
                                    className="btn btn-danger w-full"
                                    disabled={saving}
                                    onClick={async () => {
                                        setSaving(true);
                                        try {
                                            await onClearMeetup();
                                            onClose();
                                        } finally {
                                            setSaving(false);
                                        }
                                    }}
                                    style={{ minHeight: '44px' }}
                                >
                                    <FaTrash size={13} /> Clear Meetup Pin
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MeetupPinModal;
