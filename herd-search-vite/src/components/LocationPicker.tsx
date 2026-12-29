import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { FaTimes } from 'react-icons/fa';

import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const markerIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
});

interface LocationPickerProps {
    initialLat?: number;
    initialLon?: number;
    onPick?: (lat: number, lon: number) => void;
    onSelect?: (lat: number, lon: number) => void;
    onCancel: () => void;
    title?: string;
}

function MapInvalidator() {
    const map = useMap();
    useEffect(() => {
        const t = setTimeout(() => map.invalidateSize(), 150);
        return () => clearTimeout(t);
    }, [map]);
    return null;
}

function LocationMarker({ position, setPosition }: { position: L.LatLng; setPosition: (pos: L.LatLng) => void }) {
    useMapEvents({
        click(e) {
            setPosition(e.latlng);
        },
    });
    return position ? <Marker position={position} icon={markerIcon} /> : null;
}

const LocationPicker: React.FC<LocationPickerProps> = ({ initialLat, initialLon, onPick, onSelect, onCancel, title = 'Pick Map Location' }) => {
    const defaultLat = initialLat ?? 53.9277;
    const defaultLon = initialLon ?? -2.2995;
    const [position, setPosition] = useState<L.LatLng>(new L.LatLng(defaultLat, defaultLon));

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onCancel]);

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={onCancel}
            style={{ zIndex: 100001 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '92%',
                    maxWidth: '620px',
                    height: '80vh',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                <div
                    style={{
                        padding: '0.85rem 1rem',
                        background: '#181818',
                        color: 'var(--text-main)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderBottom: '1px solid var(--border)',
                    }}
                >
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{title}</h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Tap anywhere on the map to place the pin
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close location picker"
                        onClick={onCancel}
                        style={{
                            background: 'rgba(255,255,255,0.08)',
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

                <div style={{ flex: 1, position: 'relative' }}>
                    <MapContainer center={position} zoom={16} style={{ height: '100%', width: '100%' }}>
                        <MapInvalidator />
                        <TileLayer
                            attribution="&copy; OpenStreetMap contributors"
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <LocationMarker position={position} setPosition={setPosition} />
                    </MapContainer>
                </div>

                <div
                    style={{
                        padding: '0.9rem 1rem',
                        background: '#181818',
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                    }}
                >
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-main)', fontFamily: 'monospace' }}>
                        Lat: {position.lat.toFixed(6)}, Lon: {position.lng.toFixed(6)}
                    </div>
                    <div style={{ display: 'flex', gap: '0.65rem' }}>
                        <button type="button" onClick={onCancel} className="btn btn-secondary" style={{ minHeight: '44px' }}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => (onPick || onSelect)?.(position.lat, position.lng)}
                            className="btn btn-primary"
                            style={{ minHeight: '44px' }}
                        >
                            Confirm Location
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LocationPicker;
