import { FaChevronRight } from 'react-icons/fa';

/** Moves to the next welcome page, for people who tap instead of swiping. */
export default function SwipePill({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={{
                flexShrink: 0,
                alignSelf: 'center',
                marginTop: '1rem',
                padding: '10px 18px',
                minHeight: '44px',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '999px',
                fontSize: '0.8rem',
                color: 'var(--secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontWeight: 700,
                letterSpacing: '0.8px',
            }}
        >
            <span>{label}</span>
            <FaChevronRight color="var(--primary)" />
        </button>
    );
}
