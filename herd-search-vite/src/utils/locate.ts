import { festivalIdOf } from '../festivals/calendar.ts';
import { FESTIVALS, areasForFestival, festivalForGps, gpsToMapPoint, pointOnPicture, type Calibrations } from '../festivals/festivals.ts';
import type { UserData, UserLocation } from '../contexts/AuthContext';
import { OUT_OF_BOUNDS_DISTANCE_METERS, OUT_OF_BOUNDS_DURATION_MS, distanceOutsideBoundsMeters, findNearestArea, isPointInPolygon } from './mapGeometry.ts';

type SavedAreas = Parameters<typeof areasForFestival>[0];

export interface LocationUpdate {
    location: UserLocation;
    lastUpdate: number;
    currentArea: string;
    staleNotificationSent: false;
    lastKnownArea?: string;
}

const FAR_KEY = 'herd_far_oob_since';
/** Edge of the map, for someone outside it. */
const nudgeOn = (p: { x: number; y: number }) => ({ x: Math.max(0.04, Math.min(0.96, p.x)), y: Math.max(0.04, Math.min(0.96, p.y)) });

/**
 * Turns a GPS reading into what is saved for someone: a spot on the map and the area's name.
 * Null when the reading cannot be placed on any festival's map. Grown-ups and children both go through here.
 */
export function placeGpsReading(lat: number, lon: number, user: UserData, calibrations: Calibrations, allAreas: SavedAreas, now = Date.now()): LocationUpdate | null {
    // The festival comes from where they are standing, not from the map they have open
    const festivalId = festivalForGps(lat, lon, calibrations, OUT_OF_BOUNDS_DISTANCE_METERS);
    const bounds = festivalId && calibrations[festivalId];
    if (!festivalId || !bounds || bounds.east === bounds.west || bounds.north === bounds.south) return null;
    const areas = areasForFestival(allAreas, festivalId);
    if (areas.length === 0) return null;

    const festival = FESTIVALS[festivalId];
    const point = gpsToMapPoint(festival, bounds, lat, lon);
    const found = areas.find((a) => isPointInPolygon(point, a.polygon));
    // An area or position saved at the other festival means nothing on this one's map
    const cameFromOther = Boolean(user.location) && festivalIdOf(user.location) !== festivalId;
    const lastArea = !cameFromOther && user.lastKnownArea && !['unknown', 'Out of bounds', 'The Wilds'].includes(user.lastKnownArea) ? user.lastKnownArea : null;
    const onPicture = (p: { x: number; y: number }) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
    const lastSpot = !cameFromOther && user.location && onPicture(user.location) ? user.location : null;
    const save = (area: string, spot: { x: number; y: number }, known: boolean): LocationUpdate => ({
        location: { x: spot.x, y: spot.y, festivalId }, lastUpdate: now, currentArea: area, staleNotificationSent: false,
        ...(known ? { lastKnownArea: area } : cameFromOther ? { lastKnownArea: 'unknown' } : {}),
    });

    if (found) {
        localStorage.removeItem(FAR_KEY);
        return save(found.name, pointOnPicture(point, found.polygon), true); // Glamping and Caravans carry on past the edge
    }

    const nearestArea = findNearestArea(point, areas)?.name || festival.edgeArea;
    // Outside every area but within 500m of the site: check into the nearest area, pinned to the edge if off the picture
    if (distanceOutsideBoundsMeters(lat, lon, bounds) < OUT_OF_BOUNDS_DISTANCE_METERS) {
        localStorage.removeItem(FAR_KEY);
        return save(nearestArea, onPicture(point) ? point : nudgeOn(point), true);
    }

    // Well outside: has to last 5 minutes before it counts, because GPS can jump
    const farSince = Number(localStorage.getItem(FAR_KEY) || 0) || now;
    localStorage.setItem(FAR_KEY, String(farSince));
    const isOut = now - farSince >= OUT_OF_BOUNDS_DURATION_MS || cameFromOther;
    return save(isOut ? 'Out of bounds' : lastArea ?? nearestArea, isOut ? nudgeOn(point) : lastSpot ?? nudgeOn(point), false);
}

/** Someone checking in by hand is drawn in the middle of the area they chose. */
export function placeInArea(area: { name: string; polygon: { x: number; y: number }[]; festivalId: string }): LocationUpdate {
    const middle = area.polygon.reduce((sum, p) => ({ x: sum.x + p.x / area.polygon.length, y: sum.y + p.y / area.polygon.length }), { x: 0, y: 0 });
    return { location: { ...pointOnPicture(middle, area.polygon), festivalId: area.festivalId }, currentArea: area.name, lastKnownArea: area.name, lastUpdate: Date.now(), staleNotificationSent: false };
}
