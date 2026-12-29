import React from 'react';
import type { SquadMeetupPin, TentPin } from '../utils/mapGeometry';

interface MapPinsLayerProps {
    tentPin?: TentPin | null;
    meetupPin?: SquadMeetupPin | null;
    pinPlacementMode: 'tent' | 'meetup' | null;
    onCancelPlacement: () => void;
    onClickTentPin: () => void;
    onClickMeetupPin: () => void;
}

const MapPinsLayer: React.FC<MapPinsLayerProps> = ({
    tentPin,
    meetupPin,
    pinPlacementMode,
    onCancelPlacement,
    onClickTentPin,
    onClickMeetupPin,
}) => {
    return (
        <>
            {/* Placement mode helper banner */}
            {pinPlacementMode && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: 'absolute',
                        bottom: '12px',
                        left: '12px',
                        right: '68px',
                        zIndex: 25,
                        background: 'rgba(18, 18, 28, 0.94)',
                        border: `1px solid ${pinPlacementMode === 'tent' ? '#ffb74d' : '#03dac6'}`,
                        borderRadius: '12px',
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
                        backdropFilter: 'blur(8px)',
                    }}
                >
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#fff', lineHeight: 1.3 }}>
                        {pinPlacementMode === 'tent'
                            ? '⛺ Tap anywhere on the map to drop your private Tent Pin'
                            : '📌 Tap anywhere on the map to place a Squad Meetup Pin'}
                    </span>
                    <button
                        type="button"
                        onClick={onCancelPlacement}
                        style={{
                            background: 'rgba(255,255,255,0.12)',
                            border: 'none',
                            color: '#fff',
                            borderRadius: '8px',
                            padding: '6px 10px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            flexShrink: 0,
                        }}
                    >
                        Cancel
                    </button>
                </div>
            )}

            {/* Private Tent Pin */}
            {tentPin && (
                <button
                    type="button"
                    aria-label="My Tent Pin"
                    onClick={(e) => {
                        e.stopPropagation();
                        onClickTentPin();
                    }}
                    style={{
                        position: 'absolute',
                        left: `${Math.max(2, Math.min(98, tentPin.x * 100))}%`,
                        top: `${Math.max(2, Math.min(98, tentPin.y * 100))}%`,
                        transform: 'translate(-50%, -50%)',
                        zIndex: 18,
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                    }}
                >
                    <span
                        style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: 'rgba(255, 183, 77, 0.95)',
                            border: '2px solid #fff',
                            boxShadow: '0 2px 10px rgba(0,0,0,0.65)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1rem',
                        }}
                    >
                        ⛺
                    </span>
                    <span
                        style={{
                            marginTop: '3px',
                            background: 'rgba(0,0,0,0.82)',
                            color: '#ffb74d',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        My Tent
                    </span>
                </button>
            )}

            {/* Shared Squad Meetup Pin */}
            {meetupPin && (
                <button
                    type="button"
                    aria-label={`Squad Meetup Pin: ${meetupPin.note}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        onClickMeetupPin();
                    }}
                    style={{
                        position: 'absolute',
                        left: `${Math.max(2, Math.min(98, meetupPin.x * 100))}%`,
                        top: `${Math.max(2, Math.min(98, meetupPin.y * 100))}%`,
                        transform: 'translate(-50%, -50%)',
                        zIndex: 19,
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                    }}
                >
                    <span
                        className="pulsate"
                        style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #bb86fc, #03dac6)',
                            border: '2px solid #fff',
                            boxShadow: '0 0 14px rgba(3, 218, 198, 0.75)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1rem',
                        }}
                    >
                        📌
                    </span>
                    <span
                        style={{
                            marginTop: '3px',
                            background: 'rgba(0,0,0,0.85)',
                            color: '#03dac6',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            maxWidth: '120px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {meetupPin.meetTime ? `${meetupPin.meetTime} • ` : ''}
                        {meetupPin.note || 'Meetup'}
                    </span>
                </button>
            )}
        </>
    );
};

export default MapPinsLayer;
