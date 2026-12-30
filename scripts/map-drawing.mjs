// Shared drawing kit for the festival maps: trees, tents, stages, signs, walls, lights and the day and night finish.
// All artwork here is original: shapes and words only, with no festival logos or artwork.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const app = fileURLToPath(new URL('../herd-search-vite/', import.meta.url));
export const sharp = createRequire(`${app}package.json`)('sharp');
const W = 1400, H = 1055;
const INK = '#2c211b';

// --- Helpers ---
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const between = (a, b) => a + rand() * (b - a);
const pick = (list) => list[Math.floor(rand() * list.length)];
const f1 = (n) => n.toFixed(1);
const d = (pts, close = true) => `M${pts.map((p) => p.map(f1).join(' ')).join('L')}${close ? 'Z' : ''}`;
/** Rounded path through points, for roads. */
const curve = (pts) => {
    let out = `M${pts[0].map(f1).join(' ')}`;
    for (let i = 1; i < pts.length - 1; i++) out += `Q${pts[i].map(f1).join(' ')} ${f1((pts[i][0] + pts[i + 1][0]) / 2)} ${f1((pts[i][1] + pts[i + 1][1]) / 2)}`;
    return `${out}L${pts.at(-1).map(f1).join(' ')}`;
};
const inside = ([x, y], poly) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
};
const edgeDistance = ([x, y], poly) => Math.min(...poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}));
/** Evenly loose scatter inside a shape. */
const scatter = (poly, gap, margin = 0, squash = 0.75) => {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), pts = [];
    for (let i = 0; i < 9000 && pts.length < 600; i++) {
        const p = [between(Math.min(...xs), Math.max(...xs)), between(Math.min(...ys), Math.max(...ys))];
        if (inside(p, poly) && (!margin || edgeDistance(p, poly) > margin) && pts.every((q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) / squash) > gap)) pts.push(p);
    }
    return pts;
};
const centre = (poly) => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];

// --- Sprites, drawn around (0,0) at their base ---
const g = (x, y, s, body, turn = 0) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(3)})${turn ? ` rotate(${turn})` : ''}">${body}</g>`;
const ink = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const shadow = (rx, ry, x = 0, y = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#10240c" opacity=".38"/>`;

const LEAF = [['#2f6b2c', '#47913a', '#6fb24d'], ['#2a5f31', '#3f8440', '#64a757'], ['#3a7029', '#55953a', '#83b84f'], ['#275a2c', '#387a37', '#5a9c48']];
const tree = (x, y, s) => {
    const [dark, mid, light] = pick(LEAF);
    const blobs = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + rand(); return [Math.cos(a) * between(6, 9), -24 + Math.sin(a) * between(5, 8), between(6.5, 9)]; });
    const c = (list, fill, extra = '') => list.map(([cx, cy, r]) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${fill}" ${extra}/>`).join('');
    return g(x, y, s, `${shadow(15, 5, 4, 0)}<path d="M-2.5 0L-2-15L2-15L3 0Z" fill="#7a4f2c" ${ink}/><path d="M-1-9L-7-17M1-10L6-17" ${ink} fill="none"/>
        ${c(blobs, dark, ink)}${c(blobs.map(([a, b, r]) => [a, b, r - 0.6]), dark)}${c(blobs.slice(3).map(([a, b, r]) => [a * 0.8 - 1.5, b - 2, r * 0.72]), mid)}${c(blobs.slice(4).map(([a, b, r]) => [a * 0.7 - 3, b - 4, r * 0.4]), light)}
        <path d="M-9-22q2 3 4 0M-1-17q3 3 5-1M3-28q2 3 5 0" fill="none" stroke="#173d18" stroke-width="1.1" stroke-linecap="round"/>`);
};
const pine = (x, y, s) => {
    const [dark, mid] = pick([['#1f4d2d', '#32693a'], ['#23552b', '#3a7440'], ['#1c4730', '#2f6641']]);
    return g(x, y, s, `${shadow(10, 4, 3, 0)}<path d="M-2 0V-8H2V0Z" fill="#6b4527" ${ink}/>
        ${[[-6, 13], [-16, 11], [-26, 8]].map(([b, w]) => `<path d="M0 ${b - 17}L${w} ${b}L${w * 0.45} ${b - 2}L0 ${b + 2}L${-w * 0.5} ${b - 2}L${-w} ${b}Z" fill="${dark}" ${ink}/><path d="M0 ${b - 15}L${-w * 0.75} ${b - 2}L${-w * 0.2} ${b - 3}Z" fill="${mid}"/>`).join('')}`);
};
const bush = (x, y, s) => g(x, y, s, `${shadow(12, 4)}<path d="M-11 0Q-15-7-8-9Q-5-16 2-12Q10-14 10-6Q14 0 8 1Z" fill="#3f7d35" ${ink}/><path d="M-6-7Q-3-12 2-9" stroke="#7db355" stroke-width="2" fill="none" stroke-linecap="round"/>`);
const deer = (x, y, s) => g(x, y, s, `${shadow(11, 3, 0, 1)}<path d="M-6 0V-7M-3 0V-7M5 0V-7M8 0V-7" stroke="#6b4527" stroke-width="1.8"/><path d="M-8-7Q-9-14-2-13H6Q11-13 10-6Q2-4-8-7Z" fill="#b5793f" ${ink}/><path d="M-7-11L-11-19L-16-17L-12-14L-10-9Z" fill="#b5793f" ${ink}/><path d="M-11-19Q-10-25-14-28M-11-19Q-6-23-7-28M-10-23L-6-24" stroke="#6b4527" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M-2-10h.1M2-11h.1M5-9h.1M0-8h.1" stroke="#f3dcae" stroke-width="1.8" stroke-linecap="round"/>`);
const TENT = ['#d6452f', '#e07a2c', '#2f8f8c', '#3568a8', '#6b4a9c', '#e3b23a', '#3f8f56', '#b83a5e', '#4aa3b5', '#c9562f'];
const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;
const tent = (x, y, s, color = pick(TENT)) => {
    const flip = rand() < 0.5 ? -1 : 1;
    const body = rand() < 0.55
        ? `<path d="M-13 0L-5-13L9-16L16-4L2 2Z" fill="${color}" ${ink}/><path d="M-13 0L-5-13L2 2Z" fill="${shade(color, 1.25)}" ${ink}/><path d="M-7 1L-5-11L-1 1.5Z" fill="${shade(color, 0.42)}"/><path d="M-1-13L6 0M4-14.5L11-2" stroke="${shade(color, 0.65)}" stroke-width="1.1" fill="none"/>`
        : `<path d="M-15 0Q-13-14 0-15Q13-14 15 0Q0 5-15 0Z" fill="${color}" ${ink}/><path d="M-5 2Q-5-9 0-15Q7-8 6 2Z" fill="${shade(color, 1.28)}" ${ink}/><path d="M-2 2Q-2-6 1-10Q4-5 4 2Z" fill="${shade(color, 0.42)}"/><path d="M-10-10Q-9-3-10 1M11-8Q10-3 11 1" stroke="${shade(color, 0.65)}" stroke-width="1.1" fill="none"/>`;
    return g(x, y, s, `${shadow(17, 5, 2, 1)}<g transform="scale(${flip} 1)">${body}</g>`);
};
const bell = (x, y, s) => g(x, y, s, `${shadow(20, 6, 3, 1)}<path d="M-18-3L0-27L18-3Q17 2 9 3L0 5L-9 3Q-17 2-18-3Z" fill="#ead6ab" ${ink}/><path d="M0-27L18-3Q17 2 9 3Z" fill="#cdb482"/><path d="M-6 4L0-22L6 4Z" fill="#5a4028" ${ink}/><path d="M-6 4L0-22L-10 3ZM6 4L0-22L10 3Z" fill="#f6e7c4" ${ink}/><path d="M0-27V-31" ${ink}/>`);
const van = (x, y, s) => {
    const c = pick(['#4a9d9c', '#e08a3c', '#c8503f', '#5b86b8', '#e2c04b']);
    return g(x, y, s, `${shadow(19, 5, 0, 2)}<path d="M-18 0V-13Q-18-17-13-17H11Q17-16 18-8V0Z" fill="${c}" ${ink}/><path d="M-18-8V-13Q-18-17-13-17H11Q16-16 17.5-9Z" fill="#f4ead2" ${ink}/><path d="M-14-14H-6V-9H-14ZM-3-14H4V-9H-3ZM7-14H12Q15-13 15.5-9H7Z" fill="#33454d"/><circle cx="-10" cy="1" r="3.6" fill="#2c211b"/><circle cx="10" cy="1" r="3.6" fill="#2c211b"/><circle cx="-10" cy="1" r="1.4" fill="#cfc5b0"/><circle cx="10" cy="1" r="1.4" fill="#cfc5b0"/>`);
};
const car = (x, y, s) => { const c = pick(['#b9c0c2', '#4d6d92', '#a83f35', '#e8e3d6', '#3e4a4c', '#6f9a7c']); return g(x, y, s, `${shadow(12, 3.5, 0, 1)}<path d="M-11 0V-5L-6-6L-3-10H5L8-6L11-5V0Z" fill="${c}" ${ink}/><path d="M-4-6L-2-9H4L6-6Z" fill="#33454d"/><circle cx="-6" cy="0" r="2.2" fill="#2c211b"/><circle cx="6" cy="0" r="2.2" fill="#2c211b"/>`); };
const person = (x, y, s) => {
    const skin = pick(['#f0c49a', '#c68a5b', '#8a5a3a', '#e7b186']), top = pick(['#d6452f', '#e3b23a', '#3568a8', '#f2ecdc', '#6b4a9c', '#3f8f56', '#e07aa0']);
    const arms = rand() < 0.45 ? '<path d="M-3-9L-6-15M3-9L6-15"' : '<path d="M-3-9L-5-4M3-9L6-6"';
    return g(x, y, s, `${shadow(4, 1.5)}<path d="M-1.5 0V-5M1.5 0V-5" stroke="#2d3550" stroke-width="2.2"/>${arms} stroke="${skin}" stroke-width="1.7" stroke-linecap="round"/><path d="M-3-4L-3-10H3L3-4Z" fill="${top}" stroke="${INK}" stroke-width="1"/><circle cy="-12.5" r="2.7" fill="${skin}" stroke="${INK}" stroke-width="1"/>`);
};
const stall = (x, y, s, c = pick(['#d6452f', '#3568a8', '#e3b23a', '#2f8f8c'])) => g(x, y, s, `${shadow(16, 4)}<path d="M-13 0V-15H13V0Z" fill="#8a5b34" ${ink}/><path d="M-11-14H11V-7H-11Z" fill="#3a2618"/><path d="M-16-14L-12-22H12L16-14Z" fill="#f6ecd2" ${ink}/>${[-12, -4, 4].map((i) => `<path d="M${i}-22L${i * 1.33}-14H${i * 1.33 + 5.3}L${i + 4}-22Z" fill="${c}"/>`).join('')}<path d="M-13-6H13" ${ink}/>`);
const bigTop = (a, b, peaks = 1) => {
    const tops = peaks === 1 ? [0] : [-20, 0, 20];
    const w = 46, roof = peaks === 1 ? `M${-w}-20Q-14-27 0-52Q14-27 ${w}-20Z` : `M${-w}-20Q-28-24-20-44Q-13-34-10-34Q-5-38 0-52Q5-38 10-34Q13-34 20-44Q28-24 ${w}-20Z`;
    const stripes = Array.from({ length: 8 }, (_, i) => -40 + i * 11.4).filter((_, i) => i % 2 === 0).map((x) => `<path d="M${x}-20L${x + 11.4}-20L${(tops.reduce((p, t) => Math.abs(t - x) < Math.abs(p - x) ? t : p, 99)) + 1}-50Z" fill="${b}"/>`).join('');
    return `${shadow(52, 11, 3, 1)}<path d="M-42 0V-20H42V0Q0 9-42 0Z" fill="${shade(a, 0.82)}" ${ink}/><path d="M-15 4V-13Q0-22 15-13V4Q0 6-15 4Z" fill="#2a1a16" ${ink}/><clipPath id="r${a.slice(1)}${peaks}"><path d="${roof}"/></clipPath><path d="${roof}" fill="${a}"/><g clip-path="url(#r${a.slice(1)}${peaks})">${stripes}</g><path d="${roof}" fill="none" ${ink}/><path d="M${-w}-20q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0q5.7 7 11.5 0" fill="${b}" ${ink}/>${tops.map((t) => { const top = t === 0 ? -52 : -44; return `<path d="M${t} ${top}V${top - 11}" ${ink}/><path d="M${t} ${top - 11}L${t + 11} ${top - 8}L${t} ${top - 4}Z" fill="#e3b23a" ${ink}/>`; }).join('')}`;
};
const SPRITES = {
    'main-stage': `${shadow(78, 13, 2, 3)}<path d="M-66 0V-52L-48-66H48L66-52V0Z" fill="#4a4550" ${ink}/><path d="M-48-4V-46H48V-4Z" fill="#1c1626"/><path d="M-46-46L-30-8M46-46L30-8M-16-46L-10-8M16-46L10-8" stroke="#8b5fd0" stroke-width="5" opacity=".55"/><path d="M-72-50L-54-70H54L72-50Q0-61-72-50Z" fill="#d99b3a" ${ink}/><path d="M-54-70L-60-53M-27-70L-30-56M0-70V-57M27-70L30-56M54-70L60-53" stroke="#a96f22" stroke-width="2"/><path d="M-66-48H-50V0H-66ZM50-48H66V0H50Z" fill="#6a5f58" ${ink}/>${[-42, -32, -22, -12].map((y) => `<circle cx="-58" cy="${y}" r="4" fill="#221a1a"/><circle cx="58" cy="${y}" r="4" fill="#221a1a"/>`).join('')}<path d="M-70 0H70V7H-70Z" fill="#8a5b34" ${ink}/><path d="M-20-7V-16H-6V-7ZM8-7V-20H22V-7Z" fill="#c9c0d8" opacity=".8"/>${[-54, -27, 0, 27, 54].map((x, i) => `<path d="M${x}-70V-82L${x + 10}-78L${x}-74" fill="${['#d6452f', '#2f8f8c', '#f6ecd2', '#3568a8', '#e07aa0'][i]}" ${ink}/>`).join('')}`,
    parklands: bigTop('#e07a2c', '#f6d27a', 3),
    'calling-out': bigTop('#c23b34', '#e87a5c'),
    roots: bigTop('#e3b23a', '#c9562f'),
    'chai-wallahs': `${shadow(50, 10, 3, 1)}<path d="M-46-4Q-40-16-30-18L-16-40Q0-30 16-40L30-18Q40-16 46-4L38 2Q0-10-38 2Z" fill="#f1e4c3" ${ink}/><path d="M-28-6Q0-20 28-6V2Q0-6-28 2Z" fill="#6b2f3f" ${ink}/><path d="M-16-40L-24-8M16-40L24-8M0-33V-12" stroke="#c9ad74" stroke-width="1.6"/><path d="M-16-40V-48L-6-45L-16-42M16-40V-48L26-45L16-42" fill="#b83a5e" ${ink}/><path d="M-7 4H7L5 10H-5Z" fill="#c9562f" ${ink}/><path d="M-3 1q-2-3 0-5M3 1q-2-3 0-5" stroke="#fff" stroke-width="1.2" fill="none"/>`,
    'town-hall': `${shadow(46, 8, 2, 2)}<path d="M-40 0V-28H40V0Z" fill="#dccba6" ${ink}/><path d="M-24 0V-38H24V0Z" fill="#ead9b5" ${ink}/><path d="M-28-38L0-54L28-38Z" fill="#b98f5a" ${ink}/><circle cy="-44" r="4" fill="#fff7e2" ${ink}/>${[-19, -10, 6, 15].map((x) => `<path d="M${x}-34H${x + 4}V0H${x}Z" fill="#fff4d8" ${ink}/>`).join('')}<path d="M-4 0V-17Q0-22 4-17V0Z" fill="#4a2f22" ${ink}/><path d="M-36-20H-29V-9H-36ZM29-20H36V-9H29Z" fill="#33454d" ${ink}/><path d="M0-54V-66L13-62L0-58" fill="#3568a8" ${ink}/>`,
    soapbox: `${shadow(48, 8, 2, 2)}<path d="M-42 0V-26H42V0Z" fill="#a83232" ${ink}/><path d="M-26-26Q0-60 26-26Z" fill="#e3b23a" ${ink}/><path d="M-18-26Q0-48 18-26Z" fill="#c9562f" ${ink}/><path d="M-16 0V-20H16V0Z" fill="#2a1a22" ${ink}/><path d="M-16-20Q-15-8-9 0H-16ZM16-20Q15-8 9 0H16Z" fill="#d6452f" ${ink}/><path d="M-40-30V-46H-32V-30ZM32-30V-46H40V-30Z" fill="#6fb3c9" ${ink}/><path d="M-9 0V-6H9V0Z" fill="#b98a55" ${ink}/>`,
    'desert-island-disco': `${shadow(46, 8, 2, 2)}<path d="M-40 0V-20Q-38-36 0-38Q38-36 40-20V0Z" fill="#3aa6a0" ${ink}/><path d="M-13 0V-18Q0-28 13-18V0Z" fill="#23303a" ${ink}/><path d="M-34-4V-18H-20V-4ZM20-4V-18H34V-4Z" fill="#f2a65a" ${ink}/><circle cy="-43" r="9" fill="#d5dde4" ${ink}/><path d="M-9-43H9M-7-48H7M-7-38H7M0-52V-34M-5-51Q-8-43-5-35M5-51Q8-43 5-35" stroke="#7d8b99" stroke-width=".9" fill="none"/><path d="M36-2Q32-30 40-46" stroke="#8a5b34" stroke-width="4" fill="none"/><path d="M40-46Q28-54 22-44Q32-48 40-46Q38-60 28-60Q38-56 40-46Q50-58 58-50Q48-50 40-46Q54-46 56-36Q48-44 40-46Z" fill="#4c9a45" ${ink}/>`,
    picturehouse: `${shadow(44, 8, 2, 2)}<path d="M-38 0V-24H-22V-34Q0-52 22-34V-24H38V0Z" fill="#e58bb0" ${ink}/><path d="M-20-30H20V-18H-20Z" fill="#fff4d8" ${ink}/><path d="M-15-26H15M-11-22H11" stroke="#8a3a5c" stroke-width="1.8"/><path d="M-9 0V-14H9V0Z" fill="#5a2440" ${ink}/><path d="M-34-4V-16H-26V-4ZM26-4V-16H34V-4Z" fill="#a84a78" ${ink}/>${[-20, -12, -4, 4, 12, 20].map((x) => `<circle cx="${x}" cy="-15.500" r="1.500" fill="#ffe27a"/>`).join('')}`,
    'tim-peaks': `${shadow(44, 9, 2, 2)}<path d="M-34 0V-22H34V0Z" fill="#9a6538" ${ink}/><path d="M-34-16H34M-34-10H34M-34-5H34" stroke="#6f4524" stroke-width="1.2"/><path d="M-42-20L-30-40H30L42-20Z" fill="#5d3b24" ${ink}/><path d="M-36-29H36M-39-24H39" stroke="#3f2616" stroke-width="1.2"/><path d="M-7 0V-17H7V0Z" fill="#3a2114" ${ink}/><path d="M-28-15H-14V-6H-28ZM14-15H28V-6H14Z" fill="#ffd777" ${ink}/><path d="M18-40V-52H25V-38Z" fill="#8f8478" ${ink}/><path d="M21-55q-5-5 0-9q5-4 1-9" stroke="#e9e6dd" stroke-width="3" fill="none" opacity=".8"/>`,
    woodlands: `${shadow(48, 10, 2, 3)}<path d="M-40 0L-34-34L0-46L34-34L40 0Z" fill="#7a4d2a" ${ink}/><path d="M-26 0V-28L0-36L26-28V0Z" fill="#1d1526" ${ink}/><path d="M-22-28L-8 0M22-28L8 0M0-35V0" stroke="#58c08a" stroke-width="4" opacity=".5"/><path d="M-46-30L0-52L46-30L42-26L0-46L-42-26Z" fill="#4e6f2e" ${ink}/><path d="M-44 0H44V6H-44Z" fill="#9a6538" ${ink}/>`,
    'kids-calling': `${bigTop('#9a5fb5', '#f2d06b')}<path d="M44 0L50-38L55-42L58-37L51 0Z" fill="#58b0a0" ${ink}/><circle cx="-49" cy="-8" r="8" fill="#e8663f" ${ink}/><path d="M-57-8Q-49-13-41-8M-49-16V0" stroke="#fff4d8" stroke-width="1.6" fill="none"/>`,
    oktoberfest: `${shadow(48, 9, 2, 2)}<path d="M-40 0V-20H40V0Z" fill="#b98a55" ${ink}/><path d="M-46-18L-30-40H30L46-18Z" fill="#f6f0e0" ${ink}/>${[-30, -12, 6].map((x) => `<path d="M${x}-40H${x + 9}L${x * 1.5 + 13}-18H${x * 1.5}Z" fill="#4c86bd"/>`).join('')}<path d="M-46-18L-30-40H30L46-18Z" fill="none" ${ink}/><path d="M-10 6V-15H10V6Z" fill="#eaa42e" ${ink}/><path d="M10-11H17V1H10" fill="none" stroke="${INK}" stroke-width="3"/><path d="M-12-14Q-13-22-5-21Q0-26 6-21Q13-21 12-14Q6-10 0-13Q-6-10-12-14Z" fill="#fff9ea" ${ink}/><path d="M-5-8V2M0-8V2M5-8V2" stroke="#c97f18" stroke-width="1.8"/>`,
    'big-wheel': `${shadow(32, 7, 0, 2)}<path d="M-20 2L0-44L20 2" fill="none" stroke="${INK}" stroke-width="5"/><path d="M-20 2L0-44L20 2" fill="none" stroke="#e8dcc0" stroke-width="2.4"/><circle cy="-44" r="34" fill="none" stroke="${INK}" stroke-width="5"/><circle cy="-44" r="34" fill="none" stroke="#e3b23a" stroke-width="2.4"/><circle cy="-44" r="22" fill="none" stroke="${INK}" stroke-width="2"/>${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * 34, y = -44 + Math.sin(a) * 34; return `<path d="M0-44L${f1(x)} ${f1(y)}" stroke="${INK}" stroke-width="1.5"/><path d="M${f1(x - 5)} ${f1(y)}H${f1(x + 5)}L${f1(x + 3.500)} ${f1(y + 7)}H${f1(x - 3.5)}Z" fill="${TENT[i]}" ${ink}/>`; }).join('')}<circle cy="-44" r="5" fill="#d6452f" ${ink}/>`,
    'green-room': `${shadow(34, 7, 0, 2)}<path d="M-28 0V-20H28V0Z" fill="#3f7f5a" ${ink}/><path d="M-32-18Q0-40 32-18Z" fill="#2f6146" ${ink}/><path d="M0-34V-18M-14-29L-10-18M14-29L10-18" stroke="#e3b23a" stroke-width="1.6"/><path d="M-6 0V-13H6V0Z" fill="#23301f" ${ink}/><path d="M-22-13H-12V-5H-22ZM12-13H22V-5H12Z" fill="#ffd777" ${ink}/>`,
    gate: `${shadow(24, 5, 0, 2)}<path d="M-22 2V-28H-14V2ZM14 2V-28H22V2Z" fill="#9a6538" ${ink}/><path d="M-26-26H26V-38H-26Z" fill="#c98f4e" ${ink}/><path d="M-22-38L-16-46L-10-38M-6-38L0-46L6-38M10-38L16-46L22-38" fill="#d6452f" ${ink}/>`,
};

// --- What shines at night, drawn over the darkened sprites in the same coordinates ---
const WARM = '#ffd27a', HOT = '#fff0c2';
const bulbs = (pts, color = HOT, r = 1.3) => pts.map(([x, y]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${color}"/>`).join('');
const along = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / (n - 1)));
const pane = (path, color = WARM) => `<path d="${path}" fill="${color}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
const tentLamp = (color) => `${pane('M-15 4V-13Q0-22 15-13V4Q0 6-15 4Z', color)}<path d="M-7 4V-8Q0-14 7-8V4Z" fill="${HOT}" opacity=".75"/>${bulbs(along(9, (t) => [-46 + 92 * t, -19]))}`;
const LAMPS = {
    'main-stage': `<path d="M-48-4V-46H48V-4Z" fill="url(#screen)"/><path d="M-34-46L-44-4H-26ZM-12-46L-22-4H-4ZM12-46L4-4H22ZM34-46L26-4H44Z" fill="#fff" opacity=".2"/><path d="M-24-34H24V-20H-24Z" fill="#ffd9f4" opacity=".55"/>
        <path d="M-16-4V-13M0-4V-15M16-4V-13" stroke="#1a0f2a" stroke-width="4.5" stroke-linecap="round"/><path d="M-16-17V-17M0-19V-19M16-17V-17" stroke="#1a0f2a" stroke-width="5" stroke-linecap="round"/><path d="M-48-4H48" stroke="#1a0f2a" stroke-width="2"/>${bulbs(along(11, (t) => [-44 + 88 * t, -45]), '#fff', 1.6)}`,
    parklands: tentLamp('#ffb055'), 'calling-out': tentLamp('#ff8f6b'), roots: tentLamp('#ffc65a'), 'kids-calling': tentLamp('#e6a8ff'),
    'chai-wallahs': `${pane('M-28-6Q0-20 28-6V2Q0-6-28 2Z', '#ffab8a')}${bulbs(along(9, (t) => [-30 + 60 * t, -18 - 6 * Math.sin(t * Math.PI)]))}`,
    'town-hall': `${pane('M-36-20H-29V-9H-36Z')}${pane('M29-20H36V-9H29Z')}${pane('M-4 0V-17Q0-22 4-17V0Z')}${bulbs([[0, -44]], HOT, 3)}${bulbs(along(8, (t) => [-24 + 48 * t, -38]))}`,
    soapbox: `${pane('M-12-1V-18H12V-1Q0-6-12-1Z', '#ff9a6a')}${bulbs(along(9, (t) => [-26 * Math.cos(t * Math.PI), -26 - 17 * Math.sin(t * Math.PI)]))}`,
    'desert-island-disco': `${pane('M-13 0V-18Q0-28 13-18V0Z', '#58e6e2')}${pane('M-34-4V-18H-20V-4Z')}${pane('M20-4V-18H34V-4Z')}<circle cy="-43" r="8" fill="#dff8ff"/><path d="M-6-43H6M-5-47H5M-5-39H5M-3-50V-36M3-50V-36" stroke="#6fa9b8" stroke-width=".9"/><path d="M0-57V-61M-13-49L-17-51M13-49L17-51M-13-37L-17-35M13-37L17-35" stroke="#dff8ff" stroke-width="1.5" stroke-linecap="round"/>`,
    picturehouse: `${pane('M-20-30H20V-18H-20Z', HOT)}<path d="M-15-26H15M-11-22H11" stroke="#8a3a5c" stroke-width="1.8"/>${pane('M-9 0V-14H9V0Z', '#ff9ccb')}${pane('M-34-4V-16H-26V-4Z')}${pane('M26-4V-16H34V-4Z')}${bulbs(along(9, (t) => [-22 * Math.cos(t * Math.PI), -34 - 9 * Math.sin(t * Math.PI)]))}`,
    'tim-peaks': `${pane('M-28-15H-14V-6H-28Z')}${pane('M14-15H28V-6H14Z')}<path d="M-21-15V-6M21-15V-6" stroke="${INK}" stroke-width="1.2"/>${pane('M-7 0V-17H7V0Z', '#ffbe62')}${bulbs(along(10, (t) => [-40 + 80 * t, -19]))}`,
    woodlands: `${pane('M-26 0V-28L0-36L26-28V0Z', '#1d6b52')}<path d="M-20-30L-24 0H-10ZM20-30L24 0H10ZM0-36L-7 0H7Z" fill="#8dffc8" opacity=".6"/>${bulbs(along(9, (t) => [-42 + 84 * t, -30 - 20 * (1 - Math.abs(2 * t - 1))]))}`,
    oktoberfest: `${pane('M-36-2V-14H-16V-2Z')}${pane('M18-2V-14H36V-2Z')}${bulbs(along(11, (t) => [-45 + 90 * t, -18]))}`,
    'big-wheel': bulbs(along(21, (t) => [34 * Math.cos(t * 2 * Math.PI), -44 + 34 * Math.sin(t * 2 * Math.PI)]), HOT, 1.7) + bulbs(along(13, (t) => [22 * Math.cos(t * 2 * Math.PI), -44 + 22 * Math.sin(t * 2 * Math.PI)]), '#ff9fc4', 1.4) + bulbs([[0, -44]], HOT, 3),
    'green-room': `${pane('M-22-13H-12V-5H-22Z')}${pane('M12-13H22V-5H12Z')}${pane('M-6 0V-13H6V0Z')}`,
    gate: bulbs(along(7, (t) => [-23 + 46 * t, -26])) + bulbs([[-18, -40], [0, -40], [18, -40]], WARM, 1.6),
    stall: `<path d="M-11-14H11V-7H-11Z" fill="${WARM}"/>${bulbs(along(5, (t) => [-13 + 26 * t, -14]), HOT, 1.1)}`,
};

// --- Labels ---
const FONT = 'Cooper Black, Berlin Sans FB Demi, Georgia, serif';
const COLORS = { stage: ['#b5332c', '#fff3d6'], arena: ['#2c6d6b', '#fff3d6'], entrance: ['#e3a52e', '#33200f'], campsite: ['#fbf0d3', '#40301f'], parking: ['#3c5273', '#fbf0d3'] };
/** A painted sign. `lines` is what is written; `size` its letter height. */
const sign = (x, y, lines, kind, size, turn = 0) => {
    const [fill, text] = COLORS[kind], w = Math.max(...lines.map((l) => l.length)) * size * 0.6 + size * 1.1, h = lines.length * size * 1.08 + size * 0.62;
    return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${turn})"><rect x="${f1(-w / 2 + 2)}" y="${f1(-h / 2 + 3)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(size * 0.45)}" fill="#120c08" opacity=".45"/><rect x="${f1(-w / 2)}" y="${f1(-h / 2)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(size * 0.45)}" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><rect x="${f1(-w / 2 + 3.5)}" y="${f1(-h / 2 + 3.5)}" width="${f1(w - 7)}" height="${f1(h - 7)}" rx="${f1(size * 0.32)}" fill="none" stroke="${text}" stroke-width="1" opacity=".55"/>${lines.map((l, i) => `<text y="${f1((i - (lines.length - 1) / 2) * size * 1.08 + size * 0.35)}" text-anchor="middle" font-family="${FONT}" font-size="${size}" fill="${text}">${l.replace('&', '&amp;')}</text>`).join('')}</g>`;
};
// --- Ground ---
/** Whether a point is closer than `gap` to any of the roads. */
const nearAny = (roads, p, gap) => roads.some((r) => r.slice(1).some((b, i) => { const a = r[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < gap; }));

const strokes = (poly, color, n, len, id, angle) => {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    let body = '';
    for (let i = 0; i < n; i++) { const x = between(Math.min(...xs), Math.max(...xs)), y = between(Math.min(...ys), Math.max(...ys)), l = between(len * 0.4, len), a = angle + between(-0.12, 0.12); body += `M${f1(x)} ${f1(y)}q${f1(Math.cos(a) * l / 2 + between(-3, 3))} ${f1(Math.sin(a) * l / 2 + between(-3, 3))} ${f1(Math.cos(a) * l)} ${f1(Math.sin(a) * l)}`; }
    return `<clipPath id="${id}"><path d="${d(poly)}"/></clipPath><path clip-path="url(#${id})" d="${body}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".5"/>`;
};
const wall = (pts, w = 9) => { const path = curve(pts); return `<path d="${path}" fill="none" stroke="#1d160f" stroke-width="${w + 4}" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/><path d="${path}" fill="none" stroke="#6d5f55" stroke-width="${w}"/><path d="${path}" fill="none" stroke="#b9a898" stroke-width="${w - 3.5}" stroke-dasharray="7 2.6 10 2.4 5 2.8" /><path d="${path}" fill="none" stroke="#e0d2c0" stroke-width="1.6" stroke-dasharray="4 9 6 12" transform="translate(-1 -1.6)" opacity=".8"/>`; };
const track = (pts, w, dash = '') => { const path = curve(pts); return `<path d="${path}" fill="none" stroke="#4b3a22" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/><path d="${path}" fill="none" stroke="#c9ae74" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dash}/><path d="${path}" fill="none" stroke="#e6d19c" stroke-width="${w * 0.35}" stroke-linecap="round" stroke-dasharray="14 11 6 13" opacity=".8"/>`; };
const lights = (pts, sag = 12) => {
    let line = '', dots = '';
    pts.slice(1).forEach((b, i) => {
        const a = pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 62));
        for (let k = 0; k < n; k++) {
            const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], s = p(k / n), e = p((k + 1) / n);
            line += `M${f1(s[0])} ${f1(s[1])}V${f1(s[1] - 22)}Q${f1((s[0] + e[0]) / 2)} ${f1((s[1] + e[1]) / 2 - 22 + sag)} ${f1(e[0])} ${f1(e[1] - 22)}`;
            for (let q = 1; q < 6; q++) { const t = q / 6, x = s[0] + (e[0] - s[0]) * t, y = s[1] + (e[1] - s[1]) * t - 22 + sag * 2 * t * (1 - t); dots += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2" fill="#ffe489" stroke="#6b4a1a" stroke-width=".6"/>`; lamps.push(bulbs([[x, y]], HOT, 1.8)); if (q === 3) glow.push([x, y + 14, 34, '#ffdc9a', 0.6]); }
        }
    });
    return `<path d="${line}" fill="none" stroke="${INK}" stroke-width="1.8"/>${dots}`;
};
let glow = []; // light falling on things at night: [x, y, radius, colour, strength]
const TENT_GLOW = 21; // tents among trees are hidden, so theirs is left out
let lamps = []; // the lit things themselves
const lamp = (id, x, y, s) => lamps.push(g(x, y, s, LAMPS[id]));

/** Starts a picture: the same start number always gives the same picture. */
const begin = (start) => { seed = start; glow = []; lamps = []; };
const lit = () => ({ glow, lamps });

const DEFS = `<filter id="wobble" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter>
<filter id="paint" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .16  0 0 0 0 .04  0 1.500 0 0 -.62"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .15  0 0 0 0 .1  0 0 0 0 .05  0 .9 0 0 -.38"/></filter>
<radialGradient id="edge" cx=".5" cy=".5" r=".75"><stop offset=".62" stop-color="#1a1a08" stop-opacity="0"/><stop offset="1" stop-color="#1a1a08" stop-opacity=".45"/></radialGradient>`;
const frame = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="#d9c595" stroke-width="5" filter="url(#wobble)"/>`;
const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${DEFS}${defs}</defs>${body}</svg>`;
const finish = `<rect width="${W}" height="${H}" filter="url(#paint)" opacity=".8"/><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".5"/><rect width="${W}" height="${H}" fill="url(#edge)"/>`;

const day = (s) => svg(`<g filter="url(#wobble)">${s.ground}${s.drawn}</g>${finish}${s.signs}${frame}`);
/**
 * The day picture seen by night light. Darkness and lamplight are multiplied into the picture, so lamps bring back its own
 * colours instead of hanging over it like fog. Only things that shine are painted on top, with a small halo.
 */
const night = (s, woods) => {
    const colors = [...new Set(s.glow.map((i) => i[3]))];
    const defs = colors.map((c, i) => `<radialGradient id="gl${i}">${[[0, 1], [0.25, 0.8], [0.5, 0.42], [0.75, 0.12], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`).join('')
        + `<linearGradient id="screen" x2="0" y2="1"><stop offset="0" stop-color="#5a2bd0"/><stop offset=".55" stop-color="#c04be0"/><stop offset="1" stop-color="#ff8ac8"/></linearGradient>
        <filter id="halo" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="4.5"/></filter>
        <filter id="dusk"><feColorMatrix values=".9 0 0 0 0  0 .87 0 0 0  0 0 .86 0 0  0 0 0 1 0"/></filter>`;
    const light = s.glow.filter(([gx, gy, r]) => r !== TENT_GLOW || !woods.some((w) => inside([gx, gy], w))).map(([gx, gy, r, c, o]) => `<ellipse cx="${f1(gx)}" cy="${f1(gy)}" rx="${f1(r)}" ry="${f1(r * 0.78)}" fill="url(#gl${colors.indexOf(c)})" opacity="${o}" style="mix-blend-mode:screen"/>`).join('');
    const all = `<rect width="${W}" height="${H}" fill="none"/>`; // so the filters cover the whole picture
    const shining = `<g filter="url(#wobble)">${all}${s.lamps.join('')}</g>`;
    return svg(`<g filter="url(#wobble)">${s.ground}${s.drawn}</g>${finish}
        <g style="mix-blend-mode:multiply"><rect width="${W}" height="${H}" fill="#4a5f8c"/>${light}</g>
        ${shining}<g filter="url(#halo)" opacity=".6" style="mix-blend-mode:screen">${all}${shining}</g>
        <g filter="url(#dusk)">${s.signs}</g>${frame}`, defs);
};


/** Larger than the first Beat-Herder maps, because the app shows these in close-up. */
const FULL = [2800, 2110];
export const SMALL = [2000, 1507];
export const BOTH = [['', FULL], ['map-compressed/', SMALL]];
export const save = async (markup, name, sizes = BOTH) => {
    const master = await sharp(Buffer.from(markup), { density: 72 * (FULL[0] / W) * 1.02, limitInputPixels: false }).png().toBuffer();
    for (const [folder, [w, h]] of sizes) await sharp(master).resize(w, h, { fit: 'fill' }).webp({ quality: folder ? 76 : 82, effort: 5 }).toFile(`${app}public/${folder}${name}`);
};

export { W, H, INK, rand, between, pick, f1, d, curve, inside, edgeDistance, scatter, centre, g, ink, shadow, tree, pine, bush, deer, TENT, shade, tent, bell, van, car, person, stall, bigTop, SPRITES, WARM, HOT, bulbs, along, pane, tentLamp, LAMPS, sign, nearAny, strokes, wall, track, lights, lamp, TENT_GLOW, begin, lit, svg, finish, day, night };
