import type { Point, UserData } from '../contexts/AuthContext';

export interface SquadMeetupPin {
    x: number;
    y: number;
    note: string;
    meetTime?: string;
    createdByUid: string;
    createdByName: string;
    createdAt: number;
    rsvps?: Record<string, string>;
}

export interface TentPin {
    x: number;
    y: number;
    updatedAt: number;
}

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

export const isEligibleForCrown = (user: Pick<UserData, 'tier' | 'squadId' | 'squadOwnerId' | 'uid'> | null | undefined): boolean => {
    if (!user) return false;
    const hasSub = Boolean(user.tier && user.tier !== 'free');
    const isLeader = Boolean(user.squadId && user.squadOwnerId === user.uid);
    return hasSub && isLeader;
};

export const isPointInPolygon = (point: Point, polygon: Point[]): boolean => {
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
 * Humanizes relative timestamps cleanly (e.g. "Right Now", "12m ago", "3h ago", "5d ago").
 */
export const formatRelativeTime = (timestamp?: number): string => {
    if (!timestamp) return 'Unknown';
    const diffMs = Math.max(0, Date.now() - timestamp);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 2) return 'Right Now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
};

export const getFestivalDate = (): string => {
    // Festival day rolls over at 6:00 AM
    const d = new Date(Date.now() - 6 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
};
