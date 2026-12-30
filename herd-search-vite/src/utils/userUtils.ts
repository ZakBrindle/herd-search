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

export const isPhotoUrl = (url: string | null | undefined): url is string => Boolean(url && /^(https?:\/\/|data:|\/)/.test(url));

/** The Herd Search sheep, coloured by name and with the person's initials on its face. Made here, so it works offline. */
export const defaultAvatar = (displayName?: string): string => {
    const name = displayName || 'User';
    const initials = getInitials(name).replace(/[<>&]/g, '');
    const bg = getColorForName(name);
    const wool = [[64, 26, 17], [40, 31, 16], [88, 31, 16], [23, 50, 16], [105, 50, 16], [20, 76, 16], [108, 76, 16], [33, 98, 16], [95, 98, 16], [52, 108, 15], [76, 108, 15]]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="${bg}"/><g fill="#fff">${wool}<circle cx="64" cy="66" r="42"/></g><g fill="#1f1b2e"><ellipse cx="25" cy="62" rx="13" ry="7" transform="rotate(-20 25 62)"/><ellipse cx="103" cy="62" rx="13" ry="7" transform="rotate(20 103 62)"/><ellipse cx="64" cy="70" rx="34" ry="32"/></g><text x="64" y="72" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="Inter, system-ui, sans-serif" font-size="34" font-weight="700">${initials}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
