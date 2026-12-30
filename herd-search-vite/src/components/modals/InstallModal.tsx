import React from 'react';
import { FaMobileAlt } from 'react-icons/fa';
import GooglePlayButton from '../GooglePlayButton';
import Popup from '../Popup';

interface InstallModalProps {
    onClose: () => void;
}

const card: React.CSSProperties = { padding: '1rem', borderRadius: '18px', background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.07)' };
const list: React.CSSProperties = { margin: 0, paddingLeft: '1.25rem', lineHeight: 1.7 };

const InstallModal: React.FC<InstallModalProps> = ({ onClose }) => (
    <Popup
        icon={<FaMobileAlt />}
        title="Install the app"
        subtitle="Full-screen map and quicker to open."
        onClose={onClose}
        footer={<button type="button" onClick={onClose} className="btn btn-secondary">Done</button>}
    >
        <div className="popup-list">
            <section style={card}>
                <h4 style={{ margin: '0 0 0.75rem' }}>Android</h4>
                <GooglePlayButton style={{ width: '100%', boxSizing: 'border-box', marginBottom: '0.9rem' }} />
                <p style={{ margin: '0 0 0.4rem' }}>Or add the website to your home screen:</p>
                <ol style={list}>
                    <li>Tap the <strong>menu</strong> (three dots) in Chrome.</li>
                    <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                </ol>
            </section>
            <section style={card}>
                <h4 style={{ margin: '0 0 0.5rem' }}>iPhone and iPad</h4>
                <ol style={list}>
                    <li>Tap the <strong>Share</strong> button in Safari.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> at the top right.</li>
                </ol>
            </section>
        </div>
    </Popup>
);

export default InstallModal;
