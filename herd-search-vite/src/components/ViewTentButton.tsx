import { useSharedTent } from '../hooks/useTents';
import { tentPinFor, type FestivalTentPin } from '../festivals/festivals';
import type { FestivalId } from '../festivals/calendar';

/** Only there when this person has pinned their tent and shares it. */
export default function ViewTentButton({ uid, festivalId, onView }: { uid: string; festivalId: FestivalId; onView: (festivalId: FestivalId, pin: FestivalTentPin) => void }) {
    const stored = useSharedTent(uid);
    // The festival on screen first, otherwise the other one
    const found = [festivalId, ...(['beat-herder', 'kendal-calling'] as const).filter((id) => id !== festivalId)]
        .map((id) => ({ id, pin: tentPinFor(stored, id) })).find((t) => t.pin);
    if (!found?.pin) return null;
    return (
        <button
            type="button"
            onClick={() => onView(found.id, found.pin!)}
            className="btn w-full"
            style={{ background: 'rgba(255, 183, 77, 0.12)', color: '#ffb74d', border: '1px solid rgba(255, 183, 77, 0.35)', marginTop: '0.75rem', padding: '12px', borderRadius: '12px', fontSize: '0.9rem', fontWeight: 600 }}
        >
            ⛺ View Tent Location
        </button>
    );
}
