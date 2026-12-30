import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { closeUpFor, closeUpNearest, isInView, type MapView } from '../festivals/festivals';

interface MapViewControlsProps {
    /** Empty for a map that is easy to read in one picture: then there are no arrows. */
    closeUps: MapView[];
    /** What is on screen now. */
    view: MapView;
    onChange: (view: MapView) => void;
    /** Positions of everyone drawn on this map, so an arrow can say who is that way. */
    people: { x: number; y: number }[];
    /** Covers the whole screen, so it has to stay clear of the phone's own bars. */
    fullscreen?: boolean;
    /** The map shows from top to bottom, so only left to right tells the close-ups apart. */
    sideways?: boolean;
}

const glass = {
    background: 'rgba(15, 15, 26, 0.82)', border: '1px solid rgba(255, 255, 255, 0.22)', color: 'white',
    boxShadow: '0 4px 15px rgba(0,0,0,0.35)', lineHeight: 1.2,
} as const;

/** Arrows that step through the close-ups of a large site, and the name of the one on screen. Pinching zooms out to all of it. */
export default function MapViewControls({ closeUps, view, onChange, people, fullscreen, sideways }: MapViewControlsProps) {
    const index = closeUpNearest(view, closeUps, sideways);
    const whole = index < 0;
    if (closeUps.length === 0) return null;
    const offView = people.filter((p) => !isInView(p, view));
    const nearestCloseUps = offView.map((p) => closeUpFor(p, closeUps));

    const arrow = (step: -1 | 1) => {
        const target = closeUps[index + step];
        if (whole || !target) return null;
        const count = nearestCloseUps.filter((i) => i >= 0 && (step < 0 ? i < index : i > index)).length;
        return (
            <button
                type="button"
                aria-label={`Show ${target.name}${count ? `, ${count} of your squad this way` : ''}`}
                onClick={() => onChange(target)}
                style={{
                    // The touch area is wider than the tab that shows, so little of the map is covered
                    position: 'absolute', top: '50%', [step < 0 ? 'left' : 'right']: 0, transform: 'translateY(-50%)', zIndex: 45,
                    width: '48px', height: '72px', padding: 0, background: 'none', border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: step < 0 ? 'flex-start' : 'flex-end',
                }}
            >
                <span style={{
                    ...glass, width: '28px', height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    borderRadius: step < 0 ? '0 12px 12px 0' : '12px 0 0 12px',
                }}>
                    {step < 0 ? <FaChevronLeft size={18} /> : <FaChevronRight size={18} />}
                </span>
                {count > 0 && (
                    <span style={{
                        position: 'absolute', top: '-4px', [step < 0 ? 'left' : 'right']: '6px', minWidth: '20px', height: '20px', padding: '0 5px', boxSizing: 'border-box',
                        borderRadius: '10px', background: 'var(--primary)', color: '#000', fontSize: '0.72rem', fontWeight: 800,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>{count}</span>
                )}
            </button>
        );
    };

    return (
        <>
            <div aria-live="polite" style={{
                ...glass, position: 'absolute', top: fullscreen ? 'calc(12px + var(--safe-top))' : '12px', left: '50%', transform: 'translateX(-50%)', zIndex: 44, pointerEvents: 'none',
                borderRadius: '999px', padding: '4px 12px 5px', fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap', textAlign: 'center',
            }}>
                {whole ? 'Whole site' : closeUps[index].name}
                {!whole && (
                    <span aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', gap: '4px', marginTop: '3px' }}>
                        {closeUps.map((v, i) => <span key={v.name} style={{ width: '5px', height: '5px', borderRadius: '50%', background: i === index ? 'var(--secondary)' : 'rgba(255,255,255,0.35)' }} />)}
                    </span>
                )}
            </div>
            {arrow(-1)}
            {arrow(1)}
        </>
    );
}
