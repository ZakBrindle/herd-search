/**
 * Utility functions for user-related data.
 */

const AVATAR_PALETTE = [
    '#7c3aed',
    '#0891b2',
    '#db2777',
    '#059669',
    '#d97706',
    '#4f46e5',
    '#be185d',
    '#0d9488',
];

function getInitials(displayName?: string): string {
    const cleaned = (displayName || 'User').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getColorForName(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

/**
 * Returns a resilient avatar URL with an offline-safe local SVG fallback
 * (avoids sending user display names to external third-party avatar services).
 */
export const getAvatarUrl = (photoURL: string | null | undefined, displayName?: string): string => {
    if (photoURL && (photoURL.startsWith('http://') || photoURL.startsWith('https://') || photoURL.startsWith('data:') || photoURL.startsWith('/'))) {
        return photoURL;
    }
    const safeName = displayName || 'User';
    const initials = getInitials(safeName);
    const bg = getColorForName(safeName);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="48" font-weight="700">${initials}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
