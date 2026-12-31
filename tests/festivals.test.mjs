import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    KNOWN_EDITIONS, currentOrNextEdition, festivalForDate, festivalIdOf, resolveFestival, scheduleForFestival, scheduleKey,
} from '../herd-search-vite/src/festivals/calendar.ts';
import {
    FESTIVALS, areasForFestival, festivalForGps, gpsToMapPoint, closeUpFor, closeUpNearest, mapImage, mapStyleFor, openingView, pointOnPicture, tentPinFor, withTentPin,
} from '../herd-search-vite/src/festivals/festivals.ts';
import { fitView, moveView } from '../herd-search-vite/src/utils/mapView.ts';
import { isPointInPolygon, OUT_OF_BOUNDS_DURATION_MS } from '../herd-search-vite/src/utils/mapGeometry.ts';
import { placeGpsReading } from '../herd-search-vite/src/utils/locate.ts';
import { EDITIONS, parseScheduleKey, resolveActiveFestivalDay } from '../api/_lib/festivals.js';
import { mapZones, geoToMap } from '../scripts/kendal-calling/layout.mjs';

const BH = 'beat-herder';
const KC = 'kendal-calling';
const dynamic = (iso) => resolveFestival('dynamic', new Date(iso));

test('Dynamic shows the festival whose weekend it is', () => {
    for (const day of ['15', '16', '17', '18']) assert.equal(dynamic(`2027-07-${day}T12:00:00Z`), BH);
    for (const day of ['07-29', '07-30', '07-31', '08-01']) assert.equal(dynamic(`2027-${day}T12:00:00Z`), KC);
    assert.equal(dynamic('2026-07-17T12:00:00Z'), BH);
    assert.equal(dynamic('2026-08-01T12:00:00Z'), KC);
});

test('Dynamic shows the next festival between weekends', () => {
    assert.equal(dynamic('2026-07-24T12:00:00Z'), KC);
    assert.equal(dynamic('2026-12-29T12:00:00Z'), BH);
    assert.equal(dynamic('2027-07-22T12:00:00Z'), KC);
    assert.equal(dynamic('2027-08-20T12:00:00Z'), BH);
});

test('the change happens at noon on Monday, UK time', () => {
    // BST is an hour ahead of UTC, so noon in the UK is 11:00Z
    assert.equal(dynamic('2027-07-19T10:59:00Z'), BH);
    assert.equal(dynamic('2027-07-19T11:00:00Z'), KC);
    assert.equal(dynamic('2027-08-02T10:59:00Z'), KC);
    assert.equal(dynamic('2027-08-02T11:00:00Z'), BH);
    // The same instant written in other timezones
    assert.equal(dynamic('2027-07-19T20:59:00+10:00'), BH);
    assert.equal(dynamic('2027-07-19T04:00:00-07:00'), KC);
});

test('a phone set to another timezone gets the same answer', () => {
    const before = process.env.TZ;
    try {
        for (const tz of ['Pacific/Auckland', 'America/Los_Angeles', 'Europe/London']) {
            process.env.TZ = tz;
            assert.equal(dynamic('2027-07-19T10:59:00Z'), BH, tz);
            assert.equal(dynamic('2027-07-19T11:00:00Z'), KC, tz);
        }
    } finally {
        if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
    }
});

test('a manual choice wins on any date, and anything unknown means Dynamic', () => {
    assert.equal(resolveFestival(KC, new Date('2027-07-17T12:00:00Z')), KC);
    assert.equal(resolveFestival(BH, new Date('2027-07-31T12:00:00Z')), BH);
    for (const value of [undefined, null, '', 'glastonbury']) assert.equal(resolveFestival(value, new Date('2027-07-31T12:00:00Z')), KC);
});

test('after the published dates run out, the next year is assumed and marked as such', () => {
    const next = currentOrNextEdition(new Date('2027-09-01T12:00:00Z'));
    assert.deepEqual(next, { festivalId: BH, thursday: '2028-07-13', estimated: true, publishedFrom: 'Friday' });
    assert.equal(currentOrNextEdition(new Date('2027-09-01T12:00:00Z'), KC).thursday, '2028-07-27');
    assert.equal(currentOrNextEdition(new Date('2031-01-01T12:00:00Z')).estimated, true);
});

test('dates, and so Wrapped days, belong to one festival', () => {
    assert.equal(festivalForDate('2026-07-16'), BH);
    assert.equal(festivalForDate('2026-08-02'), KC);
    assert.equal(festivalForDate('2026-08-03'), null);
    assert.equal(festivalForDate('2026-07-25'), null);
    assert.equal(festivalForDate('2027-08-01'), KC);
});

test('schedules for the two festivals never mix, and old ones stay Beat-Herder\'s', () => {
    assert.equal(scheduleKey(BH, 'Thursday', '10:00'), 'Thursday-10:00');
    const schedule = {
        'Friday-21:00': { performer: 'Old act' },
        [scheduleKey(KC, 'Friday', '21:00')]: { performer: 'New act' },
    };
    assert.deepEqual(Object.values(scheduleForFestival(schedule, BH)).map((i) => i.performer), ['Old act']);
    assert.deepEqual(Object.values(scheduleForFestival(schedule, KC)).map((i) => i.performer), ['New act']);
    assert.deepEqual(scheduleForFestival(undefined, KC), {});
});

test('the reminder cron has the same calendar and only matches that festival\'s acts', () => {
    assert.deepEqual(EDITIONS, KNOWN_EDITIONS.map(({ festivalId, thursday }) => ({ festivalId, thursday })));
    assert.deepEqual(resolveActiveFestivalDay(null, { dateStr: '2027-07-30', hour: 21 }), { festivalId: KC, day: 'Friday', date: '2027-07-30' });
    // 1am on Saturday is still Friday night
    assert.equal(resolveActiveFestivalDay(null, { dateStr: '2027-07-31', hour: 1 }).day, 'Friday');
    assert.equal(resolveActiveFestivalDay(null, { dateStr: '2027-07-22', hour: 12 }), null);
    assert.deepEqual(parseScheduleKey('Friday-21:00'), { festivalId: BH, day: 'Friday', time: '21:00' });
    assert.deepEqual(parseScheduleKey(scheduleKey(KC, 'Friday', '21:00')), { festivalId: KC, day: 'Friday', time: '21:00' });
    assert.equal(parseScheduleKey('nonsense'), null);
});

test('config/festival still overrides Beat-Herder dates, for its own year only', () => {
    const config = { days: { Thursday: '2027-07-08', Friday: '2027-07-09' } };
    assert.equal(resolveActiveFestivalDay(config, { dateStr: '2027-07-09', hour: 12 }).day, 'Friday');
    assert.equal(resolveActiveFestivalDay(config, { dateStr: '2027-07-16', hour: 12 }), null);
    assert.equal(resolveActiveFestivalDay(config, { dateStr: '2027-07-30', hour: 12 }).festivalId, KC);
    const last = { days: { Thursday: '2026-07-16' } };
    assert.equal(resolveActiveFestivalDay(last, { dateStr: '2027-07-16', hour: 12 }).festivalId, BH);
});

const bhBounds = { north: 53.93, south: 53.92, east: -2.29, west: -2.31 };
const calibrations = { [BH]: bhBounds, [KC]: FESTIVALS[KC].defaultBounds };

test('a GPS fix belongs to the festival the person is standing at, whatever the date', () => {
    const now = new Date('2027-07-17T12:00:00Z');
    assert.equal(festivalForGps(54.5975, -2.7250, calibrations, 500, now), KC);
    assert.equal(festivalForGps(53.925, -2.30, calibrations, 500, now), BH);
    // Far from both: the one that is on
    assert.equal(festivalForGps(51.5, -0.12, calibrations, 500, now), BH);
    assert.equal(festivalForGps(51.5, -0.12, calibrations, 500, new Date('2027-07-30T12:00:00Z')), KC);
    assert.equal(festivalForGps(51.5, -0.12, {}, 500, now), null);
});

test('saved positions without a festival are Beat-Herder\'s', () => {
    assert.equal(festivalIdOf({ x: 0.5, y: 0.5 }), BH);
    assert.equal(festivalIdOf(null), BH);
    assert.equal(festivalIdOf({ x: 0.5, y: 0.5, festivalId: KC }), KC);
});

test('map points: corners, and the same answer as the script that placed the zones', () => {
    const b = FESTIVALS[KC].defaultBounds;
    const point = (lat, lon) => { const p = gpsToMapPoint(FESTIVALS[KC], b, lat, lon); return [p.x, p.y].map((n) => Number(n.toFixed(6))); };
    assert.deepEqual(point(b.north, b.west), [0, 0]);
    assert.deepEqual(point(b.south, b.east), [1, 1]);
    const here = { lat: 54.5975, lon: -2.7265 };
    const placed = geoToMap(here);
    assert.deepEqual(point(here.lat, here.lon), [placed.x, placed.y].map((n) => Number(n.toFixed(6))));
    // Beat-Herder keeps its plain straight-line conversion
    assert.deepEqual(gpsToMapPoint(FESTIVALS[BH], { north: 2, south: 0, east: 2, west: 0 }, 1, 0.5), { x: 0.25, y: 0.5 });
});

test('Kendal Calling zones are on the map, uniquely named and never overlap', () => {
    const zones = FESTIVALS[KC].builtInAreas;
    assert.deepEqual(zones.map((z) => z.polygon), mapZones().map((z) => z.polygon), 'run scripts/kendal-calling/build-zones.mjs');
    assert.equal(new Set(zones.map((z) => z.name)).size, zones.length);
    for (const z of zones) for (const p of z.polygon) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, z.name);
    for (let x = 0.002; x < 1; x += 0.004) for (let y = 0.002; y < 1; y += 0.004) {
        const hits = zones.filter((z) => isPointInPolygon({ x, y }, z.polygon)).map((z) => z.name);
        assert.ok(hits.length <= 1, `${hits.join(' and ')} overlap at ${x.toFixed(3)}, ${y.toFixed(3)}`);
    }
    // Checking in puts someone at the average of the corners, which has to be inside the zone
    for (const z of zones) {
        const mean = { x: z.polygon.reduce((s, p) => s + p.x, 0) / z.polygon.length, y: z.polygon.reduce((s, p) => s + p.y, 0) / z.polygon.length };
        assert.ok(isPointInPolygon(mean, z.polygon), `${z.name}: check-in point is outside the zone`);
    }
});

test('zones: Firestore ones replace the built-in ones, per festival', () => {
    const saved = [{ id: 'a', name: 'Toil Trees', polygon: [] }];
    assert.deepEqual(areasForFestival(saved, BH).map((a) => [a.name, a.festivalId]), [['Toil Trees', BH]]);
    assert.equal(areasForFestival(saved, KC), FESTIVALS[KC].builtInAreas);
    assert.deepEqual(areasForFestival([...saved, { id: 'b', name: 'Roots', polygon: [], festivalId: KC }], KC).map((a) => a.name), ['Roots']);
});

test('Glamping splits into Glamping and Caravans, on and off the picture', () => {
    const areas = areasForFestival([{ id: 'g', name: 'Glamping', polygon: [] }], BH);
    const at = (x, y) => areas.find((a) => isPointInPolygon({ x, y }, a.polygon))?.name;
    assert.deepEqual([at(0.07, 0.3), at(-0.2, 0.3), at(-0.2, -0.1)], ['Glamping', 'Glamping', 'Glamping']);
    assert.deepEqual([at(0.25, 0.15), at(0.2, -0.1), at(0.42, 0.1)], ['Caravans', 'Caravans', 'Caravans']);
    assert.equal(at(0.5, 0.5), undefined);
    for (const [x, y] of [[-0.2, 0.3], [-0.2, -0.1], [0.2, -0.1], [-0.02, -0.12], [0.3, -0.2]]) {
        const area = areas.find((a) => isPointInPolygon({ x, y }, a.polygon)), pin = pointOnPicture({ x, y }, area.polygon);
        assert.ok(pin.x >= 0 && pin.x <= 1 && pin.y >= 0 && pin.y <= 1);
        assert.equal(at(pin.x, pin.y), area.name);
    }
    const own = [{ id: 'g', name: 'Glamping', polygon: [] }, { id: 'c', name: 'Caravans', polygon: [] }];
    assert.equal(areasForFestival(own, BH).length, 2);
});

test('map pictures: every style has one with names and one without', () => {
    assert.equal(mapStyleFor(undefined, 12), 'light');
    assert.equal(mapStyleFor('dynamic', 20), 'dark');
    assert.equal(mapStyleFor('cartoon', 5), 'dark');
    assert.equal(mapStyleFor('cartoon_light', 23), 'light');
    assert.equal(mapImage(FESTIVALS[BH], 'light', false), '/map-compressed/Beat-Herder Map.webp');
    assert.equal(mapImage(FESTIVALS[BH], 'satellite', true), '/Beatherder Aerial.webp');
    assert.equal(mapImage(FESTIVALS[BH], 'dark', true, false), '/map-compressed/Beat-Herder Map Dark No Labels.webp');
    for (const f of Object.values(FESTIVALS)) for (const style of ['light', 'dark', 'satellite']) for (const url of [mapImage(f, style, true), mapImage(f, style, false), mapImage(f, style, true, false)]) {
        assert.ok(existsSync(new URL(`../herd-search-vite/public${url}`, import.meta.url)), url);
    }
    assert.equal(mapImage(FESTIVALS[KC], 'dark', false), '/map-compressed/Kendal Calling Map Dark.webp');
});

test('each festival keeps its own tent pin', () => {
    const old = { x: 0.1, y: 0.2, updatedAt: 5 };
    assert.deepEqual(tentPinFor(old, BH), old);
    assert.equal(tentPinFor(old, KC), null);
    const pin = { x: 0.7, y: 0.8, updatedAt: 9 };
    const both = withTentPin(old, KC, pin);
    assert.deepEqual([tentPinFor(both, BH), tentPinFor(both, KC)], [old, pin]);
    assert.deepEqual(withTentPin(both, KC, null), old);
    const onlyKendal = withTentPin(both, BH, null);
    assert.deepEqual([tentPinFor(onlyKendal, BH), tentPinFor(onlyKendal, KC)], [null, pin]);
    assert.equal(withTentPin(onlyKendal, KC, null), null);
});

test('close-ups cover every Kendal Calling stage and campsite, and open on the arena', () => {
    const { closeUps, startCloseUp, builtInAreas } = FESTIVALS[KC];
    assert.equal(closeUps[startCloseUp].name, 'Arena west');
    for (const v of closeUps) assert.ok(v.x >= 0 && v.y >= 0 && v.x + v.size <= 1.0001 && v.y + v.size <= 1.0001, v.name);
    const missed = builtInAreas.filter(({ polygon }) => {
        const middle = { x: polygon.reduce((s, p) => s + p.x, 0) / polygon.length, y: polygon.reduce((s, p) => s + p.y, 0) / polygon.length };
        return closeUpFor(middle, closeUps) < 0;
    }).map((a) => a.name);
    // Only these need the whole-site picture
    assert.deepEqual(missed, ['Red Gate', 'General Car Park']);
    assert.equal(closeUps[closeUpFor({ x: 0.565, y: 0.6 }, closeUps)].name, 'Arena east');
    assert.deepEqual(FESTIVALS[BH].closeUps, []);
});

test('the map opens on me, and on the usual view when I am not on it', () => {
    const bh = FESTIVALS[BH], kc = FESTIVALS[KC];
    const mine = openingView(bh, { x: 0.5, y: 0.4 });
    near(mine.size, 2 / 3);
    near(mine.x + mine.size / 2, 0.5);
    near(mine.y + mine.size / 2, 0.4);
    const corner = openingView(bh, { x: 0.98, y: 0.02 });
    near(corner.x + corner.size, 1);
    assert.equal(corner.y, 0);
    for (const nowhere of [null, { x: -0.1, y: 0.2 }]) {
        assert.equal(openingView(bh, nowhere).size, 1);
        assert.equal(openingView(kc, nowhere).name, 'Arena west');
    }
    assert.equal(openingView(kc, { x: 0.565, y: 0.6 }).name, 'Arena east');
});

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const WHOLE = { name: '', x: 0, y: 0, size: 1 };
const PAGE = { minZoom: 1, maxZoom: 6, frame: { width: 1, height: 1 } };

test('pinching keeps the place between the fingers under them, and dragging moves it with the finger', () => {
    const zoomed = moveView(WHOLE, { x: 0.3, y: 0.6 }, { x: 0.3, y: 0.6 }, 2, PAGE);
    near(zoomed.size, 0.5);
    near(zoomed.x + 0.3 * zoomed.size, 0.3);
    near(zoomed.y + 0.6 * zoomed.size, 0.6);
    const dragged = moveView(zoomed, { x: 0.5, y: 0.5 }, { x: 0.6, y: 0.4 }, 1, PAGE);
    near(dragged.x, zoomed.x - 0.05);
    near(dragged.y, zoomed.y + 0.05);
});

test('the map cannot be lost off screen, zoomed in too far, or shrunk on the page', () => {
    const corner = moveView({ ...WHOLE, size: 0.5 }, { x: 0, y: 0 }, { x: 5, y: -5 }, 1, PAGE);
    assert.deepEqual([corner.x, corner.y], [0, 0.5]);
    assert.deepEqual(fitView({ ...WHOLE, x: 0.3, size: 3 }, PAGE), WHOLE);
    near(moveView(WHOLE, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, 100, PAGE).size, 1 / 6);
    // Full screen on a tall phone: centred when zoomed out, and an edge can come as far as the middle when zoomed in
    const TALL = { minZoom: 0.85, maxZoom: 6, frame: { width: 1, height: 2.8 }, loose: true };
    near(fitView({ ...WHOLE, y: 0.4 }, TALL).y, 0);
    near(fitView({ ...WHOLE, y: -3, size: 0.5 }, TALL).y, -0.25);
});

test('the arrows know which close-up a dragged view is nearest to', () => {
    const { closeUps } = FESTIVALS[KC];
    closeUps.forEach((v, i) => {
        assert.equal(closeUpNearest(v, closeUps), i);
        assert.equal(closeUpNearest({ ...v, x: v.x + 0.01, name: '' }, closeUps), i);
    });
    assert.equal(closeUpNearest(WHOLE, closeUps), -1);
    assert.equal(closeUpNearest({ ...WHOLE, size: 0.4 }, []), -1);
});

test('GPS pins out-of-bounds readings to the map edge or corner once confirmed', () => {
    const store = new Map();
    const prevStorage = globalThis.localStorage;
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
    };
    const toilTrees = {
        id: 'toil',
        name: 'Toil Trees',
        polygon: [{ x: 0.4, y: 0.4 }, { x: 0.6, y: 0.4 }, { x: 0.6, y: 0.6 }, { x: 0.4, y: 0.6 }],
    };
    const glamping = {
        id: 'glamping',
        name: 'Glamping',
        polygon: [{ x: 0.02, y: 0.2 }, { x: 0.2, y: 0.2 }, { x: 0.2, y: 0.6 }, { x: 0.02, y: 0.6 }],
    };
    const camping = {
        id: 'camping',
        name: 'Camping',
        polygon: [{ x: 0.8, y: 0.4 }, { x: 0.98, y: 0.4 }, { x: 0.98, y: 0.6 }, { x: 0.8, y: 0.6 }],
    };
    const areas = [toilTrees, glamping, camping];
    const checkedInUser = {
        uid: 'u1',
        location: { x: 0.5, y: 0.5, festivalId: BH },
        currentArea: 'Toil Trees',
        lastKnownArea: 'Toil Trees',
    };
    const bhOnly = { [BH]: bhBounds };
    const t0 = 1_000_000;

    try {
        // Just past the left edge (inside extended Glamping): checks into Glamping and pins to the left edge
        const nearLeft = placeGpsReading(53.925, -2.312, checkedInUser, bhOnly, areas, t0);
        assert.equal(nearLeft.currentArea, 'Glamping');
        assert.equal(nearLeft.lastKnownArea, 'Glamping');
        near(nearLeft.location.x, 0.04);
        near(nearLeft.location.y, 0.5);

        // Outside every polygon but within 500m of the east edge: checks into nearest area (Camping) and pins to right edge
        const nearRight = placeGpsReading(53.925, -2.288, checkedInUser, bhOnly, areas, t0);
        assert.equal(nearRight.currentArea, 'Camping');
        assert.equal(nearRight.lastKnownArea, 'Camping');
        near(nearRight.location.x, 0.96);
        near(nearRight.location.y, 0.5);

        // Far west (> 500m): holds last spot during the 5-minute GPS-glitch grace window
        const briefJump = placeGpsReading(53.925, -2.4, checkedInUser, bhOnly, areas, t0);
        assert.equal(briefJump.currentArea, 'Toil Trees');
        assert.deepEqual(briefJump.location, { x: 0.5, y: 0.5, festivalId: BH });

        // After 5 minutes far west: marks Out of bounds and pins to the far-left edge
        const confirmedWest = placeGpsReading(53.925, -2.4, checkedInUser, bhOnly, areas, t0 + OUT_OF_BOUNDS_DURATION_MS);
        assert.equal(confirmedWest.currentArea, 'Out of bounds');
        assert.equal(confirmedWest.lastKnownArea, undefined);
        near(confirmedWest.location.x, 0.04);
        near(confirmedWest.location.y, 0.5);

        // Far southwest: pins right to the bottom-left corner
        const confirmedCorner = placeGpsReading(53.8, -2.4, checkedInUser, bhOnly, areas, t0 + OUT_OF_BOUNDS_DURATION_MS + 1000);
        assert.equal(confirmedCorner.currentArea, 'Out of bounds');
        assert.deepEqual(confirmedCorner.location, { x: 0.04, y: 0.96, festivalId: BH });

        // Back inside Toil Trees: clears the out-of-bounds timer and places inside the zone
        const backInside = placeGpsReading(53.925, -2.3, checkedInUser, bhOnly, areas, t0 + OUT_OF_BOUNDS_DURATION_MS + 2000);
        assert.equal(backInside.currentArea, 'Toil Trees');
        assert.equal(backInside.lastKnownArea, 'Toil Trees');
        near(backInside.location.x, 0.5);
        near(backInside.location.y, 0.5);
        assert.equal(store.has('herd_far_oob_since'), false);
    } finally {
        if (prevStorage === undefined) delete globalThis.localStorage;
        else globalThis.localStorage = prevStorage;
    }
});
