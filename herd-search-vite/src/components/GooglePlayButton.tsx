import { FaGooglePlay } from 'react-icons/fa';
import { isNativeApp, PLAY_STORE_URL } from '../utils/platform';

const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent);

/** Shown on the website only. iPhones cannot install from Google Play, so it is left out there. */
export default function GooglePlayButton({ style }: { style?: React.CSSProperties }) {
    if (isNativeApp || isAppleMobile) return null;
    return (
        <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener"
            style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                minHeight: '44px', padding: '8px 20px', boxSizing: 'border-box',
                background: '#000', color: '#fff', border: '1px solid #5f6368', borderRadius: '10px',
                fontSize: '0.9rem', fontWeight: 600, textDecoration: 'none',
                ...style,
            }}
        >
            <FaGooglePlay aria-hidden="true" color="var(--secondary)" /> Get it on Google Play
        </a>
    );
}
