// Festival calendar for the reminder cron. Same dates as herd-search-vite/src/festivals/calendar.ts,
// which the server cannot import; tests/festivals.test.mjs fails if the two differ.
const DAY_NAMES = ['Thursday', 'Friday', 'Saturday', 'Sunday'];
const DEFAULT_FESTIVAL_ID = 'beat-herder';

export const EDITIONS = [
    { festivalId: 'beat-herder', thursday: '2026-07-16' },
    { festivalId: 'kendal-calling', thursday: '2026-07-30' },
    { festivalId: 'beat-herder', thursday: '2027-07-15' },
    { festivalId: 'kendal-calling', thursday: '2027-07-29' },
];

function addDays(date, days) {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

/**
 * The festival day in progress, or null. `config` is the optional Firestore document config/festival:
 * `days` replaces Beat-Herder's dates for that year, and `festivals.<id>.days` does the same for any festival.
 */
export function resolveActiveFestivalDay(config, { dateStr, hour }) {
    // A festival day runs 09:00 -> 04:00, so the small hours belong to the day before
    const date = hour < 9 ? addDays(dateStr, -1) : dateStr;
    const overrides = { [DEFAULT_FESTIVAL_ID]: config?.days, ...Object.fromEntries(Object.entries(config?.festivals || {}).map(([id, f]) => [id, f?.days])) };

    for (const [festivalId, days] of Object.entries(overrides)) {
        const match = Object.entries(days || {}).find(([, d]) => d === date);
        if (match) return { festivalId, day: match[0], date };
    }
    for (const { festivalId, thursday } of EDITIONS) {
        const replaced = Object.values(overrides[festivalId] || {}).some((d) => String(d).slice(0, 4) === thursday.slice(0, 4));
        const index = replaced ? -1 : DAY_NAMES.findIndex((_, i) => addDays(thursday, i) === date);
        if (index >= 0) return { festivalId, day: DAY_NAMES[index], date };
    }
    return null;
}

/** Splits a users/{uid}.schedule key: "Thursday-10:00" is Beat-Herder, "kendal-calling:Thursday-10:00" names its festival. */
export function parseScheduleKey(key) {
    const match = /^(?:([a-z-]+):)?([A-Z][a-z]+)-(\d{1,2}:\d{2})$/.exec(key);
    return match ? { festivalId: match[1] || DEFAULT_FESTIVAL_ID, day: match[2], time: match[3] } : null;
}
