// One definition per festival. Screens read these instead of naming a festival themselves.
import {
    FESTIVAL_IDS, currentOrNextEdition, editionDates, festivalIdOf,
    type FestivalDay, type FestivalId,
} from './calendar.ts';
import { KENDAL_CALLING_BOUNDS, KENDAL_CALLING_STRETCH, KENDAL_CALLING_ZONES } from './kendalCallingZones.ts';
import { distanceOutsideBoundsMeters, isPointInPolygon, type MapGeoBounds } from '../utils/mapGeometry.ts';

type MapPoint = { x: number; y: number };
type Stops = number[][];
export type FestivalPoint = MapPoint & { festivalId?: FestivalId };
export interface FestivalArea { id: string; name: string; polygon: MapPoint[]; festivalId: FestivalId }
/** A square-on crop of the map, as shares of the whole picture. Same shape as the picture, so one `size` does for both sides. */
export interface MapView { name: string; x: number; y: number; size: number }
export const WHOLE_MAP: MapView = { name: 'Whole site', x: 0, y: 0, size: 1 };
export interface FestivalStage { name: string; imageUrl: string }

export interface Festival {
    id: FestivalId;
    name: string;
    /** File names in public/ (full size) and public/map-compressed/. */
    maps: Record<MapStyle, string>;
    /** The same pictures without names on them. Only in public/map-compressed/. */
    mapsNoLabels: Record<MapStyle, string>;
    /** Close-ups to step through, left to right, for a site too big to read in one picture. Empty: always show all of it. */
    closeUps: MapView[];
    /** The close-up to open on when we do not know where the person is. */
    startCloseUp: number;
    waterOverlay: string | null;
    medOverlay: string | null;
    /** The admin's loose icon layers were drawn for the first Beat-Herder map. The redrawn one has its stages painted in. */
    hasIconLayers: boolean;
    /** Firestore document in config/ with the GPS corners. */
    calibrationDoc: string;
    defaultBounds: MapGeoBounds | null;
    stretch: { x: Stops; y: Stops } | null;
    /** Used until zones for this festival exist in the areas collection. */
    builtInAreas: FestivalArea[];
    /** Area to name when someone is just outside every zone and none is nearer. */
    edgeArea: string;
    stages: FestivalStage[];
    /** Stage choices when adding an act by hand. */
    scheduleStages: string[];
}

const stage = (name: string, file = name, folder = ''): FestivalStage => ({ name, imageUrl: `/area-logos/${folder}${file}.png` });
const kcStage = (name: string, file: string) => stage(name, file, 'kendal-calling/');

export const FESTIVALS: Record<FestivalId, Festival> = {
    'beat-herder': {
        id: 'beat-herder',
        name: 'Beat-Herder',
        maps: { light: 'Beat-Herder Map.webp', dark: 'Beat-Herder Map Dark.webp', satellite: 'Beatherder Aerial.webp' },
        mapsNoLabels: { light: 'Beat-Herder Map No Labels.webp', dark: 'Beat-Herder Map Dark No Labels.webp', satellite: 'Beatherder Aerial No Labels.webp' },
        closeUps: [],
        startCloseUp: 0,
        waterOverlay: 'BH water map overlap.png',
        medOverlay: 'BH med tent map overlay.png',
        hasIconLayers: false,
        calibrationDoc: 'map',
        defaultBounds: null,
        stretch: null,
        builtInAreas: [],
        edgeArea: 'Glamping',
        stages: [
            stage('Main Stage'), stage('Working Mens Club'), stage('Factory', 'The Factory'), stage('Bushrocker Hi-Fi'),
            stage('Toil Trees'), stage('Garage'), stage('The Ring'), stage('Fortress'), stage('Sunrise'), stage('Launderette'),
            stage('Bubba Gumma', 'BubbaGumma'), stage('Smoking Tentacles'),
        ],
        scheduleStages: [
            'Main Stage', 'The Ring', 'Fortress', 'Toil Trees', 'Garage', 'The Snug', 'Working Mens Club', 'Bushrocker Hi-Fi',
            'Sunrise', 'Factory', 'Bubba Gumma', 'Launderette', 'Smoking Tentacles', 'Waterfall', 'Campfire', 'Other',
        ],
    },
    'kendal-calling': {
        id: 'kendal-calling',
        name: 'Kendal Calling',
        maps: { light: 'Kendal Calling Map.webp', dark: 'Kendal Calling Map Dark.webp', satellite: 'Kendal Calling Map Aerial.webp' },
        mapsNoLabels: { light: 'Kendal Calling Map No Icons.webp', dark: 'Kendal Calling Map Dark No Labels.webp', satellite: 'Kendal Calling Map Aerial No Labels.webp' },
        closeUps: [
            { name: 'West camps', x: 0, y: 0, size: 0.46 },
            { name: 'Arena west', x: 0.19, y: 0.31, size: 0.48 },
            { name: 'Arena east', x: 0.38, y: 0.31, size: 0.48 },
            { name: 'East camps', x: 0.42, y: 0, size: 0.5 },
            { name: 'Deer Lodge', x: 0.46, y: 0.46, size: 0.54 },
        ],
        startCloseUp: 1,
        waterOverlay: 'Kendal Calling Water.webp',
        medOverlay: null, // The 2026 maps do not show a medical point we could place, and a wrong one is worse than none
        hasIconLayers: false,
        calibrationDoc: 'map-kendal-calling',
        defaultBounds: KENDAL_CALLING_BOUNDS,
        stretch: KENDAL_CALLING_STRETCH,
        builtInAreas: KENDAL_CALLING_ZONES.map(({ id, name, polygon }) => ({ id: `kendal-calling-${id}`, name, polygon, festivalId: 'kendal-calling' as const })),
        edgeArea: 'Village Green',
        stages: [
            kcStage('Main Stage', 'main-stage'), kcStage('Parklands', 'parklands'), kcStage('Calling Out', 'calling-out'),
            kcStage('Woodlands', 'woodlands'), kcStage('Chai Wallahs', 'chai-wallahs'), kcStage('Tim Peaks Diner', 'tim-peaks'),
            kcStage('The Town Hall', 'town-hall'), kcStage('Soapbox', 'soapbox'), kcStage('Desert Island Disco', 'desert-island-disco'),
            kcStage('Roots', 'roots'), kcStage('The Picturehouse', 'picturehouse'), kcStage('Kids Calling', 'kids-calling'),
        ],
        scheduleStages: [
            'Main Stage', 'Parklands', 'Calling Out', 'Woodlands', 'Chai Wallahs', 'Tim Peaks Diner', 'The Town Hall', 'Soapbox',
            'Blind Badger', 'Desert Island Disco', 'Roots', 'The Picturehouse', 'Kids Calling', 'Oktoberfest', 'Stagger Inn', 'Lost Eden', 'Other',
        ],
    },
};

export type MapStyle = 'light' | 'dark' | 'satellite';

/** Map style for a saved preference. "dynamic" and the older "cartoon" follow the clock: dark from 8pm to 6am. */
export const mapStyleFor = (preference: string | undefined, hour: number): MapStyle => {
    if (!preference || preference === 'dynamic' || preference === 'cartoon') return hour >= 20 || hour < 6 ? 'dark' : 'light';
    if (preference === 'cartoon_dark') return 'dark';
    return preference === 'satellite' ? 'satellite' : 'light';
};

export const mapImage = (festival: Festival, style: MapStyle, highQuality: boolean, labels = true): string =>
    labels ? `${highQuality ? '' : '/map-compressed'}/${festival.maps[style]}` : `/map-compressed/${festival.mapsNoLabels[style]}`;

export const overlayImage = (file: string, highQuality: boolean): string => `${highQuality ? '' : '/map-compressed'}/${file}`;

export const isInView = (p: MapPoint, v: MapView): boolean => p.x >= v.x && p.x <= v.x + v.size && p.y >= v.y && p.y <= v.y + v.size;

/** The close-up that shows a point best (nearest its middle), or -1 when only the whole map does. */
export const closeUpFor = (p: MapPoint, closeUps: MapView[]): number => {
    const offCentre = (v: MapView) => Math.max(Math.abs(p.x - v.x - v.size / 2), Math.abs(p.y - v.y - v.size / 2)) / v.size;
    const best = closeUps.filter((v) => isInView(p, v)).sort((a, b) => offCentre(a) - offCentre(b))[0];
    return best ? closeUps.indexOf(best) : -1;
};

/** How far the map is zoomed in when it opens on someone and there is no ready-made close-up of where they are: 1.5 = 50% closer. */
const OPENING_ZOOM = 1.5;

/** What the map shows when it opens: the part around `me`, or the festival's usual view when I am not on this map. */
export const openingView = ({ closeUps, startCloseUp }: Festival, me: MapPoint | null): MapView => {
    if (!me || !isInView(me, WHOLE_MAP)) return closeUps[startCloseUp] ?? WHOLE_MAP;
    const ready = closeUps[closeUpFor(me, closeUps)];
    if (ready) return ready;
    const size = 1 / OPENING_ZOOM;
    const from = (middle: number) => Math.max(0, Math.min(1 - size, middle - size / 2));
    return { name: '', x: from(me.x), y: from(me.y), size };
};

/** Which close-up a view amounts to after free dragging and zooming: the nearest one, or -1 when it shows most of the site. */
export const closeUpNearest = (view: MapView, closeUps: MapView[], sideways = false): number => {
    const same = closeUps.findIndex((v) => v.x === view.x && v.y === view.y && v.size === view.size);
    if (same >= 0 || view.size > 0.75) return same;
    const apart = closeUps.map((v) => Math.hypot(v.x + v.size / 2 - view.x - view.size / 2, sideways ? 0 : v.y + v.size / 2 - view.y - view.size / 2));
    return apart.indexOf(Math.min(...apart));
};

const zone = (text: string): MapPoint[] => text.split(' ').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
/**
 * Beat-Herder's Glamping zone, split in two. Most of both fields lies past the top left of the picture, so these run off it.
 * The line between them goes from the gap in the wall to just inside the top left corner, and on in the same direction.
 */
const GLAMPING = zone('0.246,0.381 0.018,0 -0.132,-0.25 -0.4,-0.25 -0.4,0.86 0,0.58');
const CARAVANS = zone('0.246,0.381 0.018,0 -0.132,-0.25 0.34,-0.25 0.437,0 0.522,0.109 0.4,0.205 0.318,0.28');
/** Used until the areas collection has a Caravans zone of its own. */
const splitGlamping = (areas: FestivalArea[]): FestivalArea[] => areas.some((a) => a.name === 'Caravans') ? areas : areas.flatMap((a) =>
    a.name === 'Glamping' ? [{ ...a, polygon: GLAMPING }, { ...a, id: `${a.id}-caravans`, name: 'Caravans', polygon: CARAVANS }] : [a]);

/** Where to draw someone whose zone runs off the picture: the nearest spot that is on it and still in their zone. */
export const pointOnPicture = (p: MapPoint, polygon: MapPoint[]): MapPoint => {
    if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) return p;
    const x = Math.max(0.04, Math.min(0.96, p.x)), y = Math.max(0.04, Math.min(0.96, p.y));
    for (let step = 0; step <= 0.3; step += 0.02) {
        const spot = [{ x: x + step, y }, { x: x - step, y }, { x, y: y + step }, { x, y: y - step }].find((s) => s.x >= 0 && s.y >= 0 && isPointInPolygon(s, polygon));
        if (spot) return spot;
    }
    return { x, y };
};

/** Zones for one festival: its Firestore zones if there are any, otherwise the ones shipped with the app. */
export const areasForFestival = (allAreas: { id: string; name: string; polygon: MapPoint[]; festivalId?: unknown }[], festivalId: FestivalId): FestivalArea[] => {
    const saved = allAreas.filter((a) => festivalIdOf(a) === festivalId).map((a) => ({ ...a, festivalId }));
    if (festivalId === 'beat-herder') return splitGlamping(saved);
    return saved.length > 0 ? saved : FESTIVALS[festivalId].builtInAreas;
};

const bend = (value: number, stops: Stops): number => {
    let i = 1;
    while (i < stops.length - 1 && value > stops[i][0]) i++;
    const [from, to] = [stops[i - 1], stops[i]];
    return from[1] + ((value - from[0]) / (to[0] - from[0])) * (to[1] - from[1]);
};

/** GPS position as a 0-1 point on the festival's map. Outside 0-1 means off the picture. */
export const gpsToMapPoint = (festival: Festival, bounds: MapGeoBounds, lat: number, lon: number): MapPoint => {
    const x = (lon - bounds.west) / (bounds.east - bounds.west);
    const y = (bounds.north - lat) / (bounds.north - bounds.south);
    return festival.stretch ? { x: bend(x, festival.stretch.x), y: bend(y, festival.stretch.y) } : { x, y };
};

export type Calibrations = Partial<Record<FestivalId, MapGeoBounds>>;

/**
 * Festival a GPS fix belongs to. This goes by where the person is, never by which map they are looking at,
 * so browsing the other map cannot move them. Away from both sites it is the festival that is on, or next.
 */
export const festivalForGps = (lat: number, lon: number, calibrations: Calibrations, nearMeters: number, now: Date = new Date()): FestivalId | null => {
    const nearest = FESTIVAL_IDS.filter((id) => calibrations[id])
        .map((id) => ({ id, distance: distanceOutsideBoundsMeters(lat, lon, calibrations[id]!) }))
        .sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) return null;
    const scheduled = currentOrNextEdition(now).festivalId;
    return nearest.distance < nearMeters || !calibrations[scheduled] ? nearest.id : scheduled;
};

/** Example days for the admin's Wrapped preview. */
export const demoWrappedDays = (festival: Festival, friendUid: string, now: Date = new Date()) => {
    const dates = editionDates(currentOrNextEdition(now, festival.id));
    const [first, second, third, fourth] = festival.stages.map((s) => s.name);
    const day = (dayName: FestivalDay, areasVisited: Record<string, number>, together: number, total: number) =>
        ({ dayName, date: dates[dayName], areasVisited, friendsProximity: { [friendUid]: together }, totalTimeActiveMs: total });
    return [
        day('Thursday', { [second]: 7200000, 'Out of bounds': 28800000 }, 5400000, 14400000),
        day('Friday', { [first]: 10800000, [third]: 5400000 }, 7200000, 21600000),
        day('Saturday', { [first]: 14400000, [fourth]: 7200000 }, 7200000, 25200000),
    ];
};

// --- Private tent pins ---
// users/{uid}.tentPin keeps Beat-Herder's pin at the top level, as before, and other festivals' pins under "pins".

export interface FestivalTentPin { x: number; y: number; updatedAt: number }
export type StoredTentPin = Partial<FestivalTentPin> & { pins?: Partial<Record<FestivalId, FestivalTentPin | null>> };

export const tentPinFor = (stored: StoredTentPin | null | undefined, festivalId: FestivalId): FestivalTentPin | null => {
    if (festivalId !== 'beat-herder') return stored?.pins?.[festivalId] ?? null;
    return typeof stored?.x === 'number' && typeof stored.y === 'number' ? { x: stored.x, y: stored.y, updatedAt: stored.updatedAt ?? 0 } : null;
};

export const withTentPin = (stored: StoredTentPin | null | undefined, festivalId: FestivalId, pin: FestivalTentPin | null): StoredTentPin | null => {
    const own = festivalId === 'beat-herder' ? pin : tentPinFor(stored, 'beat-herder');
    const pins = Object.fromEntries(Object.entries({ ...stored?.pins, ...(festivalId === 'beat-herder' ? {} : { [festivalId]: pin }) }).filter(([, p]) => p));
    if (!own && Object.keys(pins).length === 0) return null;
    return { ...own, ...(Object.keys(pins).length > 0 ? { pins } : {}) };
};
