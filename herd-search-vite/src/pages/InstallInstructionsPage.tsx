import { useNavigate } from 'react-router-dom';
import GooglePlayButton from '../components/GooglePlayButton';
import { FaApple, FaAndroid, FaShareSquare, FaEllipsisV, FaArrowLeft, FaBell } from 'react-icons/fa';

export default function InstallInstructionsPage() {
    const navigate = useNavigate();

    return (
        <div className="app-container" style={{ padding: '20px', color: 'var(--text-main)' }}>
            <header style={{ marginBottom: '2rem', justifyContent: 'flex-start', gap: '1rem' }}>
                <button
                    type="button"
                    aria-label="Go back"
                    onClick={() => navigate(-1)}
                    className="icon-button"
                    style={{ width: '44px', height: '44px', border: 'none', cursor: 'pointer' }}
                >
                    <FaArrowLeft />
                </button>
                <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Install Herd Search</h1>
            </header>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem', borderColor: 'rgba(3, 218, 198, 0.35)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--secondary)', fontWeight: 700 }}>
                        <FaBell /> Why install to your Home Screen?
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                        Installing gives you full-screen map navigation, faster offline festival map loading, and enables live push notifications on iPhone (iOS Safari requires Home Screen installation for notifications).
                    </p>
                </div>

                {/* iOS Section */}
                <div className="card" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '0 0 0.75rem', fontSize: '1.15rem', color: 'var(--text-main)' }}>
                        <FaApple size={22} /> iOS (Safari)
                    </h2>
                    <ol style={{ paddingLeft: '20px', lineHeight: 1.8, color: 'var(--text-muted)', margin: 0 }}>
                        <li>Open this site in <strong>Safari</strong> (if you opened it inside WhatsApp or Instagram, tap &ldquo;Open in Safari&rdquo; first).</li>
                        <li>Tap the <strong>Share</strong> button <FaShareSquare style={{ verticalAlign: 'middle', color: 'var(--secondary)' }} /> at the bottom of the screen.</li>
                        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                        <li>Tap <strong>Add</strong> in the top-right corner, then open Herd Search from your Home Screen.</li>
                    </ol>
                </div>

                {/* Android Section */}
                <div className="card" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '0 0 0.75rem', fontSize: '1.15rem', color: '#3ddc84' }}>
                        <FaAndroid size={22} /> Android
                    </h2>
                    <GooglePlayButton style={{ alignSelf: 'stretch', marginBottom: '0.75rem' }} />
                    <p style={{ margin: '0 0 0.5rem', color: 'var(--text-muted)' }}>Or add the website to your Home Screen:</p>
                    <ol style={{ paddingLeft: '20px', lineHeight: 1.8, color: 'var(--text-muted)', margin: 0 }}>
                        <li>Open this site in <strong>Chrome</strong>.</li>
                        <li>Tap the menu button <FaEllipsisV style={{ verticalAlign: 'middle', color: 'var(--secondary)' }} /> in the top-right corner.</li>
                        <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
                        <li>Follow the prompt to install Herd Search.</li>
                    </ol>
                </div>
            </div>
        </div>
    );
}
