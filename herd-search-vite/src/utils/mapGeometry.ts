import type { Point, UserData } from '../contexts/AuthContext';

export interface TentPin {
    x: number;
    y: number;
    updatedAt: number;
}

export interface MapGeoBounds {
    north: number;
    south: number;
    east: number;
    west: number;
}

export const OUT_OF_BOUNDS_DISTANCE_METERS = 500;
export const OUT_OF_BOUNDS_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const getPartyhatImg = (skin?: string): string => {
    if (skin === 'dino') return '/dino-hat.png';
    if (skin === 'princess') return '/princess-hat.png';
    if (skin === 'wizard') return '/wizard-hat.png';
    return '/party-hat.png';
};

export const getTrafficconeImg = (skin?: string): string => {
    if (skin === 'green') return '/traffic-cone-green.png';
    if (skin === 'purple') return '/traffic-cone-purple.png';
    if (skin === 'rainbow') return '/traffic-cone-rainbow.png';
    return '/traffic-cone.png';
};

export const isEligibleForCrown = (user: Pick<UserData, 'tier' | 'subscriptionExpiry' | 'squadId' | 'squadOwnerId' | 'uid'> | null | undefined): boolean => {
    if (!user) return false;
    const hasSub = Boolean(user.tier && user.tier !== 'free' && (user.subscriptionExpiry || 0) > Date.now());
    const isLeader = Boolean(user.squadId && user.squadOwnerId === user.uid);
    return hasSub && isLeader;
};

export const isPointInPolygon = (point: Point, polygon: Point[]): boolean => {
    if (!polygon || polygon.length < 3) return false;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x;
        const yi = polygon[i].y;
        const xj = polygon[j].x;
        const yj = polygon[j].y;

        const intersect =
            yi > point.y !== yj > point.y &&
            point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
    }
    return inside;
};

/**
 * Computes exact geodesic Haversine distance in meters between two lat/lon points.
 */
export const haversineDistanceMeters = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number => {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Returns how many meters a GPS coordinate lies outside the calibrated map rectangle (0 if inside).
 */
export const distanceOutsideBoundsMeters = (
    lat: number,
    lon: number,
    bounds: MapGeoBounds
): number => {
    const minLat = Math.min(bounds.south, bounds.north);
    const maxLat = Math.max(bounds.south, bounds.north);
    const minLon = Math.min(bounds.west, bounds.east);
    const maxLon = Math.max(bounds.west, bounds.east);

    const clampedLat = Math.max(minLat, Math.min(maxLat, lat));
    const clampedLon = Math.max(minLon, Math.min(maxLon, lon));

    if (clampedLat === lat && clampedLon === lon) return 0;
    return haversineDistanceMeters(lat, lon, clampedLat, clampedLon);
};

/**
 * Finds the nearest festival area polygon to a normalized map point (useful near edge areas like Glamping).
 */
export const findNearestArea = <T extends { name: string; polygon: Point[] }>(
    point: Point,
    areas: T[]
): T | null => {
    let bestArea: T | null = null;
    let bestDist = Infinity;

    for (const area of areas) {
        if (!area.polygon || area.polygon.length === 0) continue;
        // Exact distance to the nearest edge (or vertex) of the area polygon
        for (let i = 0, j = area.polygon.length - 1; i < area.polygon.length; j = i++) {
            const a = area.polygon[j];
            const b = area.polygon[i];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const lenSq = dx * dx + dy * dy;
            const t = lenSq > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq)) : 0;
            const d = Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
            if (d < bestDist) {
                bestDist = d;
                bestArea = area;
            }
        }
    }

    return bestArea;
};

export const clusterUsers = (users: UserData[], threshold = 0.04): Array<{ users: UserData[]; centroid: Point }> => {
    const clusters: Array<{ users: UserData[]; centroid: Point }> = [];
    const visited = new Set<string>();

    for (let i = 0; i < users.length; i++) {
        const u1 = users[i];
        if (visited.has(u1.uid) || !u1.location) continue;

        const cluster = [u1];
        visited.add(u1.uid);

        for (let j = i + 1; j < users.length; j++) {
            const u2 = users[j];
            if (visited.has(u2.uid) || !u2.location) continue;

            const dist = Math.hypot(u1.location.x - u2.location.x, u1.location.y - u2.location.y);
            if (dist < threshold) {
                cluster.push(u2);
                visited.add(u2.uid);
            }
        }

        const sumX = cluster.reduce((acc, u) => acc + (u.location?.x || 0), 0);
        const sumY = cluster.reduce((acc, u) => acc + (u.location?.y || 0), 0);
        clusters.push({
            users: cluster,
            centroid: { x: sumX / cluster.length, y: sumY / cluster.length },
        });
    }

    return clusters;
};

/**
 * Humanizes relative timestamps cleanly (e.g. "Right Now", "12m ago", "3h ago", "5 days ago").
 */
export const formatRelativeTime = (timestamp?: number | null): string => {
    if (!timestamp) return 'Unknown';
    const diffMs = Math.max(0, Date.now() - timestamp);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 2) return 'Right Now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
    const diffWeeks = Math.floor(diffDays / 7);
    return diffWeeks === 1 ? '1 week ago' : `${diffWeeks} weeks ago`;
};

export const getFestivalDate = (): string => {
    // Festival day rolls over at 6:00 AM
    const d = new Date(Date.now() - 6 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
};
