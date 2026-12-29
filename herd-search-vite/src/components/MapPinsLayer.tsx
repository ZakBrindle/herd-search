import React from 'react';
import type { Point } from '../contexts/AuthContext';
import type { TentPin } from '../utils/mapGeometry';
import { isInView, type MapView } from '../festivals/festivals';

interface MapPinsLayerProps {
    /** The part of the map on screen. */
    view: MapView;
    tentPin?: TentPin | null;
    isPlacingTent: boolean;
    onPlaceTentAt: (pos: Point) => void;
    onCancelPlacement: () => void;
    onClickTentPin: () => void;
}

const MapPinsLayer: React.FC<MapPinsLayerProps> = ({
    view,
    tentPin,
    isPlacingTent,
    onPlaceTentAt,
    onCancelPlacement,
    onClickTentPin,
}) => {
    const handleOverlayTap = (e: React.MouseEvent<HTMLDivElement>) => {
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.max(0.01, Math.min(0.99, view.x + view.size * (e.clientX - rect.left) / rect.width));
        const y = Math.max(0.01, Math.min(0.99, view.y + view.size * (e.clientY - rect.top) / rect.height));
        onPlaceTentAt({ x, y });
    };

    return (
        <>
            {/* Dedicated full-map tap capture overlay when placing Tent Pin */}
            {isPlacingTent && (
                <div
                    role="button"
                    tabIndex={0}
                    aria-label="Tap anywhere on map to place your Tent Pin"
                    onClick={handleOverlayTap}
                    style={{
                        position: 'absolute',
                        inset: 0,
                        zIndex: 24,
                        cursor: 'crosshair',
                        background: 'rgba(255, 183, 77, 0.08)',
                    }}
                />
            )}

            {/* Placement mode helper banner */}
            {isPlacingTent && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: 'absolute',
                        bottom: '12px',
                        left: '12px',
                        right: '68px',
                        zIndex: 26,
                        background: 'rgba(18, 18, 28, 0.94)',
                        border: '1px solid #ffb74d',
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
                        ⛺ Tap anywhere on the map to drop your private Tent Pin
                    </span>
                    <button
                        type="button"
                        onClick={onCancelPlacement}
                        style={{
                            background: 'rgba(255,255,255,0.14)',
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
            {tentPin && isInView(tentPin, view) && (
                <button
                    type="button"
                    aria-label="My Tent Pin"
                    onClick={(e) => {
                        e.stopPropagation();
                        onClickTentPin();
                    }}
                    style={{
                        position: 'absolute',
                        left: `${Math.max(2, Math.min(98, (tentPin.x - view.x) / view.size * 100))}%`,
                        top: `${Math.max(2, Math.min(98, (tentPin.y - view.y) / view.size * 100))}%`,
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
        </>
    );
};

export default MapPinsLayer;
