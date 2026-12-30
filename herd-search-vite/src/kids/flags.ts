/** Flag colours a parent can give their child. The server only accepts these: api/_lib/children.js. */
export const FLAG_COLORS: Record<string, string> = {
    red: '#ff5a5f',
    orange: '#ff9f43',
    yellow: '#ffd93d',
    green: '#4cd97b',
    teal: '#2ed9c3',
    blue: '#4da3ff',
    purple: '#a97bff',
    pink: '#ff7ac3',
};

export const flagImage = (color: string) => `/flags/${color}.svg`;

/** Child sign-ins are made by the server with this start. Ordinary ones never have an underscore. */
export const isChildUid = (uid: string | undefined | null) => Boolean(uid?.startsWith('child_'));
