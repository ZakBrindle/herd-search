// Festival dates and the rules for picking a festival from a date. No imports, so tests and scripts can load it directly.
// api/_lib/festivals.js holds the same dates for the reminder cron; tests/festivals.test.mjs fails if the two drift apart.

export type FestivalId = 'beat-herder' | 'kendal-calling';
export type FestivalPreference = 'dynamic' | FestivalId;
export type FestivalDay = 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

/** Everything saved before there was a second festival has no festival id, and belongs to Beat-Herder. */
export const DEFAULT_FESTIVAL_ID: FestivalId = 'beat-herder';
export const FESTIVAL_IDS: FestivalId[] = ['beat-herder', 'kendal-calling'];
export const FESTIVAL_DAYS: FestivalDay[] = ['Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface FestivalEdition {
    festivalId: FestivalId;
    /** Date of the Thursday, YYYY-MM-DD in UK time. The other three days follow on. */
    thursday: string;
    /** True when the organiser has not published the dates and we assumed the same weekend as the year before. */
    estimated?: boolean;
    /** First day the organiser publishes, when that is not the Thursday. Only changes the dates we show people. */
    publishedFrom?: FestivalDay;
}

export const KNOWN_EDITIONS: FestivalEdition[] = [
    { festivalId: 'beat-herder', thursday: '2026-07-16' },
    { festivalId: 'kendal-calling', thursday: '2026-07-30' },
    // beatherder.co.uk publishes 16-18 July 2027 (Fri-Sun); Thursday 15th is only our early-arrival day.
    { festivalId: 'beat-herder', thursday: '2027-07-15', publishedFrom: 'Friday' },
    // kendalcalling.co.uk publishes Thursday 29 July - Sunday 1 August 2027.
    { festivalId: 'kendal-calling', thursday: '2027-07-29' },
];

export const isFestivalId = (value: unknown): value is FestivalId => FESTIVAL_IDS.includes(value as FestivalId);

export const isFestivalPreference = (value: unknown): value is FestivalPreference => value === 'dynamic' || isFestivalId(value);

/** Festival a saved record belongs to. Records without one predate Kendal Calling. */
export const festivalIdOf = (record: { festivalId?: unknown } | null | undefined): FestivalId =>
    isFestivalId(record?.festivalId) ? record.festivalId : DEFAULT_FESTIVAL_ID;

export const addDays = (date: string, days: number): string => {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
};

/** UK wall-clock time as "YYYY-MM-DDTHH:mm", whatever timezone the phone is set to. */
export const londonTime = (now: Date): string => {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).formatToParts(now).map((p) => [p.type, p.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

export const editionDates = (edition: FestivalEdition): Record<FestivalDay, string> => ({
    Thursday: edition.thursday,
    Friday: addDays(edition.thursday, 1),
    Saturday: addDays(edition.thursday, 2),
    Sunday: addDays(edition.thursday, 3),
});

/** An edition runs from midnight on Thursday until noon on Monday, when the campsites empty. */
const editionEnd = (edition: FestivalEdition) => `${addDays(edition.thursday, 4)}T12:00`;

/** Known editions, plus the same weekend in later years once the published dates run out. */
const editionsThrough = (date: string): FestivalEdition[] => {
    const editions = [...KNOWN_EDITIONS];
    for (const festivalId of FESTIVAL_IDS) {
        let last = KNOWN_EDITIONS.filter((e) => e.festivalId === festivalId).sort((a, b) => a.thursday.localeCompare(b.thursday)).at(-1)!;
        while (last.thursday <= date) {
            last = { ...last, thursday: addDays(last.thursday, 364), estimated: true };
            editions.push(last);
        }
    }
    return editions.sort((a, b) => a.thursday.localeCompare(b.thursday));
};

/** The edition on now or, between festivals, the next one. Pass a festival id to look at that festival only. */
export const currentOrNextEdition = (now: Date = new Date(), festivalId?: FestivalId): FestivalEdition => {
    const time = londonTime(now);
    return editionsThrough(time.slice(0, 10)).find((e) => (!festivalId || e.festivalId === festivalId) && time < editionEnd(e))!;
};

export const resolveFestival = (preference: unknown, now: Date = new Date()): FestivalId =>
    isFestivalId(preference) ? preference : currentOrNextEdition(now).festivalId;

/** Festival whose Thursday-Sunday includes this date, or null on any other date. */
export const festivalForDate = (date: string): FestivalId | null =>
    editionsThrough(date).find((e) => date >= e.thursday && date <= addDays(e.thursday, 3))?.festivalId ?? null;

// --- Personal schedules ---
// users/{uid}.schedule is one map. Beat-Herder keeps its original "Thursday-10:00" keys, and any other festival
// prefixes them ("kendal-calling:Thursday-10:00"), so both can hold an act in the same slot.

export const scheduleKey = (festivalId: FestivalId, day: string, time: string): string =>
    festivalId === DEFAULT_FESTIVAL_ID ? `${day}-${time}` : `${festivalId}:${day}-${time}`;

export const scheduleForFestival = <T extends object>(schedule: Record<string, T> | null | undefined, festivalId: FestivalId): Record<string, T> =>
    Object.fromEntries(Object.entries(schedule || {}).filter(([key]) => {
        const owner = FESTIVAL_IDS.find((id) => key.startsWith(`${id}:`)) ?? DEFAULT_FESTIVAL_ID;
        return owner === festivalId;
    }));
