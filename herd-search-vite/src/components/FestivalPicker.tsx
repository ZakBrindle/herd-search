import { FaCalendarAlt } from 'react-icons/fa';
import { FESTIVAL_IDS, currentOrNextEdition, editionDates, londonTime, type FestivalId, type FestivalPreference } from '../festivals/calendar';
import { FESTIVALS } from '../festivals/festivals';

interface FestivalPickerProps {
    preference: FestivalPreference;
    scheduledFestivalId: FestivalId;
    onChoose: (preference: FestivalPreference) => void;
}

const shortDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Which festival's map, zones and schedule to show. Dynamic follows the calendar. */
export default function FestivalPicker({ preference, scheduledFestivalId, onChoose }: FestivalPickerProps) {
    const next = currentOrNextEdition();
    const isOn = londonTime(new Date()).slice(0, 10) >= next.thursday;
    const describe = (id: FestivalId) => {
        const edition = currentOrNextEdition(new Date(), id);
        const dates = editionDates(edition);
        return `${edition.estimated ? 'Expected ' : ''}${shortDate(dates[edition.publishedFrom ?? 'Thursday'])} – ${shortDate(dates.Sunday)} ${dates.Sunday.slice(0, 4)}`;
    };
    const options: { value: FestivalPreference; label: string; detail: string }[] = [
        { value: 'dynamic', label: 'Dynamic', detail: `${FESTIVALS[scheduledFestivalId].name} is ${isOn ? 'on now' : 'next'}` },
        ...FESTIVAL_IDS.map((id) => ({ value: id, label: FESTIVALS[id].name, detail: describe(id) })),
    ];

    return (
        <div style={{ width: '100%', marginBottom: '20px', boxSizing: 'border-box' }}>
            <h3 id="festival-picker" style={{ fontSize: '1.1rem', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FaCalendarAlt color="#03dac6" /> Festival
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: '#888' }}>
                Dynamic shows the festival that is on, or the next one. Your squad and pass work at both.
            </p>
            <div role="radiogroup" aria-labelledby="festival-picker" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {options.map(({ value, label, detail }) => {
                    const selected = preference === value;
                    return (
                        <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onChoose(value)}
                            style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                                minHeight: '48px', padding: '10px 16px', borderRadius: '12px', cursor: 'pointer', textAlign: 'left',
                                background: selected ? '#03dac6' : '#1e1e1e', color: selected ? '#000' : '#fff',
                                border: selected ? '1px solid #03dac6' : '1px solid #333',
                            }}
                        >
                            <span style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>{label}</span>
                            <span style={{ fontSize: '0.78rem', opacity: 0.75, textAlign: 'right' }}>{detail}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
