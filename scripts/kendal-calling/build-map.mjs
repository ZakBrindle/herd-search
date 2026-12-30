// Draws the Kendal Calling maps, stage badges and water overlay. All artwork here is original: shapes and words only,
// with no festival logos or artwork. Roads and woods follow OpenStreetMap (© OpenStreetMap contributors, ODbL).
// Run: node scripts/kendal-calling/build-map.mjs   (add "night" to redraw only the night map; needs the npm packages in herd-search-vite; fonts come from Windows)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ZONES, arena, geoToMap, osm, plan, toMap } from './layout.mjs';

const app = fileURLToPath(new URL('../../herd-search-vite/', import.meta.url));
const sharp = createRequire(`${app}package.json`)('sharp');
const W = 1400, H = 1055;
const INK = '#2c211b';

// --- Helpers ---
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const between = (a, b) => a + rand() * (b - a);
const pick = (list) => list[Math.floor(rand() * list.length)];
const f1 = (n) => n.toFixed(1);
const at = (from, p) => { const m = toMap(from, p); return [m.x * W, m.y * H]; };
const road = (text) => osm(text).map((p) => at(plan, p));
const shape = (id) => { const z = ZONES.find((i) => i.id === id); return z.points.map((p) => at(z.from, p)); };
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

// --- Geography ---
const OSM = {
    drive: '2837,2677 2640,2722 2414,2871 2333,2867 2281,2854 2089,2756 1976,2785 1711,2852 1473,2925 1439,2969 1388,3063 1347,3166 1317,3299 1298,3457 1292,3628 1287,3841 1245,4156 1222,4333 1203,4452 1186,4506 1118,4595 1010,4756',
    lane: '2977,2574 2923,2596 2872,2615 2837,2677 2837,2750 2793,2978 2696,3285 2576,3714 2553,3803 2528,3935 2556,4022 2600,4156 2594,4198 2556,4240 2542,4282 2540,4306 2520,4420 2480,4560',
    red: '1245,4156 1227,4141 1191,3943 1130,3737 1072,3565 1038,3514 906,3410 870,3394 789,3307 755,3249 698,3178 679,3119 557,3030',
    east: '2540,4306 2300,4300 2181,4306 1863,4292 1700,4330 1509,4337 1300,4260 1240,4170',
};
const WOODS = [
    '1998,3112 2071,3007 2139,2983 2079,2794 1962,2962 1998,3112',
    '1665,2822 1905,2631 1941,2578 1890,2547 1628,2760 1665,2822',
    '1343,3280 1415,3063 1539,2930 1573,2986 1422,3222 1343,3280',
    '2396,3983 2344,3907 2333,3705 2196,3772 2159,3799 2153,3848 2316,4159 2396,3983',
    '2816,2905 2698,3293 2665,3455 2773,3383 2846,3529 3098,3427 3129,3285 2881,2877 2816,2905',
    '1363,4261 1352,4450 1476,4521 1951,4078 1901,3947 1692,4084 1534,4082 1454,4337 1386,4169 1363,4261',
].map((t) => road(t));
const A = (...p) => at(arena, p);
const ARENA = [A(300, 455), A(345, 380), A(340, 290), A(355, 150), A(470, 95), A(600, 95), A(770, 160), A(775, 250), A(880, 285), A(885, 440), A(800, 520), A(855, 610), A(890, 660), A(890, 712), A(798, 716), A(730, 752), A(400, 697)];
const EDEN = [A(326, 572), A(495, 574), A(630, 604), A(700, 608), A(800, 657), A(885, 690), A(798, 716), A(730, 752), A(640, 744), A(400, 697)];
const HILL = [A(455, 92), A(545, 22), A(775, 100), A(765, 155), A(605, 160), A(600, 98)];
const ARENA_WOODS = [
    [A(345, 285), A(350, 170), A(395, 200), A(385, 285)], [A(300, 455), A(350, 385), A(385, 392), A(370, 440), A(325, 478)],
    [A(470, 342), A(530, 342), A(520, 372), A(478, 376)], [A(640, 372), A(690, 372), A(700, 410), A(655, 420)], [A(566, 512), A(640, 516), A(690, 520), A(640, 545), A(575, 530)],
];
const ARENA_PATHS = [
    [A(445, 340), A(442, 405), A(490, 435), A(555, 443), A(625, 425), A(665, 398)],
    [A(445, 335), A(495, 275), A(535, 300), A(565, 365)], [A(632, 225), A(650, 352)], [A(645, 302), A(725, 377), A(752, 372), A(800, 325)],
    [A(372, 458), A(400, 485), A(500, 512), A(535, 505)], [A(376, 480), A(378, 560), A(440, 590), A(560, 645), A(630, 658), A(690, 630), A(718, 550)],
    [A(620, 432), A(662, 490), A(665, 512), A(738, 530), A(785, 440), A(750, 372)], [A(695, 625), A(835, 682)], [A(510, 632), A(530, 672), A(610, 668), A(690, 690), A(770, 680)],
];
const isArena = (z) => z.from === arena;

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
// Arena: [zone, sprite position in arena-plan pixels, sprite size, sign lines, sign offset]
const STAGES = [
    ['main-stage', [523, 200], 1.32, ['MAIN STAGE'], [0, 20], 23],
    ['chai-wallahs', [690, 212], 1.12, ['Chai Wallahs'], [0, 17]],
    ['oktoberfest', [522, 308], 0.95, ['Oktoberfest'], [0, 16]],
    ['town-hall', [690, 302], 1.0, ['Town Hall', '& Stagger Inn'], [0, 21], 14],
    ['soapbox', [820, 400], 1.05, ['Soapbox &', 'Blind Badger'], [0, 21], 14],
    ['calling-out', [412, 440], 1.1, ['Calling Out'], [0, 16]],
    ['big-wheel', [520, 482], 0.86, ['Big Wheel'], [0, 12], 13],
    ['parklands', [640, 490], 1.14, ['Parklands'], [0, 16]],
    ['tim-peaks', [378, 535], 1.0, ['Tim Peaks Diner'], [0, 15]],
    ['green-room', [556, 556], 0.72, ['Green Room'], [0, 11], 12],
    ['desert-island-disco', [668, 562], 0.88, ['Desert Island', 'Disco'], [0, 18], 13],
    ['picturehouse', [760, 565], 0.92, ['Picturehouse'], [0, 13], 14],
    ['kids-calling', [783, 640], 0.78, ['Kids Calling'], [0, 12], 14],
    ['woodlands', [428, 622], 0.98, ['Woodlands'], [0, 14]],
    ['roots', [575, 624], 0.92, ['Roots'], [0, 13]],
];
const ENTRANCES = [['main-arena-entrance', [392, 335], ['Main Arena', 'Entrance']], ['emperors-entrance', [815, 314], ['Emperors', 'Entrance']], ['deer-lodge-entrance', [846, 685], ['Deer Lodge', 'Entrance']]];
const CAMP_SIGNS = [
    ['tangerine-fields', ['Tangerine', 'Fields'], 14], ['live-in-vehicles', ['Live-in', 'Vehicles'], 15], ['the-shire', ['The Shire'], 21], ['quiet-camping', ['Quiet Camping'], 14], ['accessible-camping', ['Accessible', 'Camping'], 14],
    ['haye-parks', ['Haye', 'Parks'], 14], ['saddleback-view', ['Saddleback', 'View', '(Family)'], 14], ['bracken-meadow', ['Bracken', 'Meadow'], 15], ['great-holmes', ['Great Holmes', '24 Hour Party People'], 14],
    ['emperors-fields', ['Emperors', 'Fields'], 18], ['emperors-fields-south', ['Emperors', 'South'], 12], ['deer-lodge', ['Deer Lodge'], 21], ['great-plains', ['Great', 'Plains'], 15],
];
const camps = ZONES.filter((z) => z.kind === 'campsite').map((z) => [z.id, shape(z.id)]);
const signPlaces = CAMP_SIGNS.map(([id, lines, size]) => { const c = centre(shape(id)); return { id, lines, size, x: c[0], y: c[1], w: Math.max(...lines.map((l) => l.length)) * size * 0.3 + 8, h: lines.length * size * 0.54 + 5 }; });
const underSign = ([x, y]) => signPlaces.some((s) => Math.abs(x - s.x) < s.w + 5 && y > s.y - s.h + 2 && y < s.y + s.h + 11);

// --- Scene ---
const ALL_ROADS = [road(OSM.lane), road(OSM.red), road(OSM.east), road(OSM.drive)];
const nearRoad = (p, gap) => ALL_ROADS.some((r) => r.slice(1).some((b, i) => { const a = r[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < gap; }));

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

function scene({ labels }) {
    seed = 7; glow = []; lamps = [];
    const sprites = []; // [y, svg], drawn back to front
    const add = (y, svg) => sprites.push([y, svg]);
    let ground = `<rect width="${W}" height="${H}" fill="#74a044"/>`;
    // Patchwork fields
    const fields = [
        [[[0, 0], [130, 0], [150, 180], [40, 200], [0, 330]], '#86ad4a', 1.2], [[[130, 0], [420, 30], [380, 130], [160, 120]], '#5c9140', 0.2], [[[420, 0], [1400, 0], [1400, 230], [1190, 220], [900, 90], [420, 40]], '#8fae50', 0.35],
        [[[1190, 200], [1400, 200], [1400, 700], [1290, 680], [1250, 400]], '#b3b458', 1.9], [[[0, 330], [60, 360], [250, 640], [300, 900], [0, 1055]], '#7ea546', 1.1], [[[300, 830], [900, 830], [640, 960], [380, 1055], [0, 1055], [90, 900]], '#5f9441', 0.15],
        [[[880, 700], [1400, 640], [1400, 1055], [1150, 900]], '#94ad4d', 0.6], [[[1000, 430], [1120, 420], [1240, 700], [1180, 800], [1080, 700]], '#5b8f3f', 1.3], [[[620, 200], [900, 180], [900, 330], [720, 400], [600, 330]], '#6c9a42', 0.5],
    ];
    fields.forEach(([poly, color, angle], i) => { ground += `<path d="${d(poly)}" fill="${color}"/>${strokes(poly, shade(color, 0.72), 70, 120, `fd${i}${labels}`, angle)}${strokes(poly, shade(color, 1.22), 50, 90, `fl${i}${labels}`, angle)}`; });
    fields.forEach(([poly]) => { ground += `<path d="${d(poly)}" fill="none" stroke="#2d5a26" stroke-width="7" stroke-linejoin="round" stroke-dasharray="16 3 9 4" opacity=".75"/><path d="${d(poly)}" fill="none" stroke="#5f9440" stroke-width="3" stroke-dasharray="8 8 12 6" transform="translate(-1 -2)" opacity=".8"/>`; });
    WOODS.forEach((w) => { ground += `<path d="${d(w)}" fill="#2f6230" opacity=".9"/>`; });
    camps.forEach(([id, poly], i) => {
        const c = { 'deer-lodge': '#79ad4b', 'great-plains': '#92b84c', 'emperors-fields': '#83b04c', 'emperors-fields-south': '#83b04c' }[id] ?? '#7fb04a';
        ground += `<path d="${d(poly)}" fill="${c}" stroke="#2f5b22" stroke-width="3" stroke-linejoin="round"/>${strokes(poly, shade(c, 0.8), 60, 50, `ca${i}${labels}`, between(0, 3))}`;
    });
    ground += `<path d="${d(shape('village-green'))}" fill="#a3c25c" stroke="#2f5b22" stroke-width="3"/>`;
    ZONES.filter((z) => z.kind === 'parking').forEach((z, i) => { const p = shape(z.id); ground += `<path d="${d(p)}" fill="#a9a55b" stroke="#5b5a2c" stroke-width="2.500"/>${strokes(p, '#7f7a3d', 40, 60, `pk${i}${labels}`, 0.1)}`; });
    // Arena
    ground += `<path d="${d(HILL)}" fill="#3d7434"/><path d="${d(ARENA)}" fill="#9dbf57" stroke="#2f5b22" stroke-width="4" stroke-linejoin="round"/>${strokes(ARENA, '#7fa445', 220, 60, `ar${labels}`, 0.15)}${strokes(ARENA, '#c3d47a', 120, 46, `al${labels}`, 0.1)}`;
    ground += `<path d="${d([A(425, 165), A(470, 205), A(570, 205), A(600, 235), A(560, 262), A(470, 262)])}" fill="#c4b264" opacity=".75"/>`;
    ground += `<path d="${d(EDEN)}" fill="#2d5f35" stroke="#1c4224" stroke-width="3"/>${strokes(EDEN, '#1f4a2a', 120, 40, `ed${labels}`, 0.2)}`;
    ARENA_WOODS.forEach((w) => { ground += `<path d="${d(w)}" fill="#3a7032"/>`; });
    ARENA_PATHS.forEach((p) => { ground += track(p, 7); });
    // Village paths
    [[[388, 60], [512, 197], [626, 264], [738, 553], [832, 600], [893, 885], [842, 945]], [[566, 655], [738, 553], [893, 468]], [[772, 182], [893, 468], [1048, 826], [893, 885]], [[566, 655], [870, 908]], [[503, 411], [818, 302]], [[380, 750], [566, 655]]]
        .forEach((p) => { ground += track(p.map((q) => at((v) => [344.7 + 0.4436 * (290 + v[0] / 2.247), 0.4434 * (880 + v[1] / 2.247)], q)), 5); });
    ground += track([at(plan, [723, 683]), at(plan, [755, 690]), at(plan, [782, 712]), at(plan, [786, 738]), at(plan, [776, 760])], 6);
    ground += track([at(plan, [770, 600]), at(plan, [752, 605]), at(plan, [745, 618]), at(plan, [727, 627])], 6);
    ALL_ROADS.forEach((r) => { ground += wall(r, 10); });

    // Woods and hedgerow trees
    const wood = (poly, gap, pines, s) => scatter(poly, gap, 3).forEach(([x, y]) => { if (!nearRoad([x, y], 14)) add(y, (rand() < pines ? pine : tree)(x, y, between(s * 0.85, s * 1.15))); });
    WOODS.forEach((w) => wood(w, 23, 0.35, 1.05));
    wood(HILL, 25, 0.6, 1.05);
    ARENA_WOODS.forEach((w) => wood(w, 20, 0.3, 0.78));
    const stageSpots = [...STAGES.map(([, p]) => A(...p)), ...ENTRANCES.map(([, p]) => A(...p))];
    const clearOfStages = ([x, y], rx = 62, up = 12, down = 62) => stageSpots.every(([sx, sy]) => Math.abs(x - sx) > rx || y < sy - down || y > sy + up + 24);
    const eden = A(600, 705);
    scatter(EDEN, 25, 6).filter((p) => clearOfStages(p, 58, 26, 14) && !(Math.abs(p[0] - eden[0]) < 80 && p[1] > eden[1] - 14 && p[1] < eden[1] + 44)).forEach(([x, y]) => add(y, (rand() < 0.65 ? pine : tree)(x, y, between(0.82, 1.02))));
    const busy = [...ZONES.map((z) => shape(z.id)), ARENA, EDEN, HILL, ...WOODS];
    scatter([[14, 20], [1386, 20], [1386, 1036], [14, 1036]], 62).filter((p) => !nearRoad(p, 24) && busy.every((b) => !inside(p, b) && edgeDistance(p, b) > 16)).forEach(([x, y], i) => add(y, i % 5 === 1 ? deer(x, y, 0.95) + deer(x + 24, y + 7, 0.8) : i % 5 === 3 ? bush(x, y, 1) + bush(x + 15, y + 4, 0.75) : (rand() < 0.2 ? pine : tree)(x, y, between(0.9, 1.35))));

    // Camps
    camps.forEach(([id, poly]) => {
        const posh = ['deer-lodge', 'great-plains', 'emperors-fields', 'emperors-fields-south', 'tangerine-fields'].includes(id), vans = id === 'live-in-vehicles';
        scatter(poly, vans ? 27 : posh && id !== 'great-plains' ? 29 : 22, vans ? 10 : 9).filter((p) => (!labels || !underSign(p)) && !nearRoad(p, 13)).forEach(([x, y]) => {
            const s = between(0.72, 0.9);
            add(y, vans ? van(x, y, 0.8) : posh && rand() < (id === 'tangerine-fields' || id === 'great-plains' ? 0.35 : 0.8) ? bell(x, y, s) : tent(x, y, s, id === 'tangerine-fields' ? pick(['#e07a2c', '#e8963a', '#d9622a']) : undefined));
            if (rand() < 0.45) glow.push([x, y - 6, TENT_GLOW, pick(['#ffd9a0', '#ffc98a', '#ffe6b8', '#ffdcb0']), 0.95]);
        });
    });
    ZONES.filter((z) => z.kind === 'parking').forEach((z) => { const p = shape(z.id), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); for (let y = Math.min(...ys) + 12; y < Math.max(...ys); y += 17) for (let x = Math.min(...xs) + 10; x < Math.max(...xs); x += 23) if (inside([x, y], p) && edgeDistance([x, y], p) > 9 && !nearRoad([x, y], 14) && rand() < 0.86) add(y, car(x + between(-2, 2), y, 0.72)); });
    // Village Green stalls and a campfire
    const green = shape('village-green'), [gx, gy] = centre(green);
    scatter(green, 34, 13).filter(([x, y]) => !(Math.abs(x - gx) < 70 && Math.abs(y - gy) < 22)).forEach(([x, y]) => { add(y, stall(x, y, 0.7)); lamp('stall', x, y, 0.7); glow.push([x, y - 2, 34, '#ffdc9a', 0.8]); });

    // Arena
    STAGES.forEach(([id, p, s]) => { const [x, y] = A(...p); add(y, g(x, y, s, SPRITES[id])); });
    ENTRANCES.forEach(([, p]) => { const [x, y] = A(...p); add(y, g(x, y, 0.85, SPRITES.gate)); lamp('gate', x, y, 0.85); glow.push([x, y - 12, 48, '#ffe0a4', 0.85]); });
    [[490, 398], [530, 402], [570, 398], [610, 395], [700, 385], [725, 410], [465, 405], [545, 372], [590, 372], [735, 480], [735, 460], [500, 520], [455, 505], [610, 270], [625, 245], [420, 270]].map((p) => A(...p)).forEach(([x, y]) => { add(y, stall(x, y, 0.72)); lamp('stall', x, y, 0.72); glow.push([x, y - 2, 40, pick(['#ffdc9a', '#ffcf9a', '#ffe8b8']), 0.8]); });
    const crowd = [A(440, 215), A(470, 228), A(600, 228), A(600, 262), A(470, 264)];
    scatter(crowd, 9.500, 2).forEach(([x, y]) => { if (!labels || Math.abs(x - A(523, 200)[0]) > 92 || y > A(523, 200)[1] + 38) add(y, person(x, y, between(0.8, 1))); });
    scatter(ARENA, 24, 10).filter((p) => !inside(p, EDEN) && !ARENA_WOODS.some((w) => inside(p, w)) && clearOfStages(p, 56, 24, 4)).forEach(([x, y]) => { add(y, person(x, y, between(0.78, 0.95))); if (rand() < 0.6) add(y + 1, person(x + between(6, 9), y + between(-2, 3), between(0.78, 0.95))); });
    // Bunting lights round the arena, village and gates
    add(A(500, 430)[1], lights([A(445, 385), A(480, 442), A(565, 440), A(660, 432), A(745, 440)]));
    add(A(500, 262)[1] + 4, lights([A(432, 250), A(470, 266)]));
    add(A(700, 520)[1], lights([A(640, 520), A(715, 522), A(795, 518)]));
    add(green[3][1], lights([green[3], green[2], green[1]]));
    [['green-gate', 0, 10], ['silver-gate', 0, 12], ['red-gate', 0, 6]].forEach(([id, dx, dy]) => { const [x, y] = centre(shape(id)); add(y + dy, g(x + dx, y + dy, 0.85, SPRITES.gate)); lamp('gate', x + dx, y + dy, 0.85); glow.push([x + dx, y + dy - 12, 48, '#ffe0a4', 0.85]); });

    const drawn = sprites.sort((a, b) => a[0] - b[0]).map((s) => s[1]).join('');

    // Coloured stage light for the night picture
    [['main-stage', '#b06bff', 95], ['parklands', '#ff8a3c', 62], ['calling-out', '#ff5a4c', 58], ['woodlands', '#4cf0a0', 58], ['roots', '#ffd24c', 50], ['desert-island-disco', '#3cd8e0', 52], ['chai-wallahs', '#ff9ac0', 48], ['town-hall', '#ffdf9a', 46], ['soapbox', '#ff5f4c', 48], ['picturehouse', '#ff8ac0', 46], ['kids-calling', '#c890ff', 42], ['tim-peaks', '#ffb84c', 48], ['oktoberfest', '#ffd27a', 48], ['big-wheel', '#ffe27a', 48], ['green-room', '#7ae0a0', 36]]
        .forEach(([id, color, r]) => { const [, p, s] = STAGES.find((i) => i[0] === id), [x, y] = A(...p); lamp(id, x, y, s); glow.push([x, y - 22 * s, r * 1.1, '#fff0d8', 0.9], [x, y + 8, r * 1.9, color, 0.85]); });

    const signs = labels ? [
        ...STAGES.map(([, p, , lines, off, size = 17], i) => { const [x, y] = A(...p); return sign(x + off[0], y + off[1], lines, ['Big Wheel', 'Green Room'].includes(lines[0]) ? 'arena' : 'stage', size, [-1.5, 1.2, -0.8][i % 3]); }),
        ...ENTRANCES.map(([, p, lines]) => { const [x, y] = A(...p); return sign(x, y + 17, lines, 'entrance', 12); }),
        ...signPlaces.map(({ x, y, lines, size }, i) => sign(x, y, lines, 'campsite', size, [-1.5, 1, 0][i % 3])),
        sign(...A(600, 705), ['Lost Eden'], 'arena', 24, -2), sign(gx, gy, ['Village', 'Green'], 'arena', 15), sign(...A(610, 418), ['Food & Bars'], 'arena', 14),
        ...[['green-gate', 'Green Gate', 0, 24], ['silver-gate', 'Silver Gate', 0, 25], ['red-gate', 'Red Gate', 78, 0]].map(([id, t, dx, dy]) => { const [x, y] = centre(shape(id)); return sign(x + dx, y + dy, [t], 'entrance', 15); }),
        ...[['west-car-park', ['General', 'Car Park'], 0, 0], ['emperors-car-park', ['Emperors', 'Car Park'], 0, 0], ['deer-lodge-car-park', ['Deer Lodge', 'Car Park'], 0, 0]].map(([id, t, dx, dy]) => { const [x, y] = centre(shape(id)); return sign(x + dx, y + dy, t, 'parking', 13); }),
    ].join('') : '';
    return { ground, drawn, signs, glow, lamps };
}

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
const night = (s) => {
    const colors = [...new Set(s.glow.map((i) => i[3]))];
    const defs = colors.map((c, i) => `<radialGradient id="gl${i}">${[[0, 1], [0.25, 0.8], [0.5, 0.42], [0.75, 0.12], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`).join('')
        + `<linearGradient id="screen" x2="0" y2="1"><stop offset="0" stop-color="#5a2bd0"/><stop offset=".55" stop-color="#c04be0"/><stop offset="1" stop-color="#ff8ac8"/></linearGradient>
        <filter id="halo" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="4.5"/></filter>
        <filter id="dusk"><feColorMatrix values=".9 0 0 0 0  0 .87 0 0 0  0 0 .86 0 0  0 0 0 1 0"/></filter>`;
    const light = s.glow.filter(([gx, gy, r]) => r !== TENT_GLOW || !WOODS.some((w) => inside([gx, gy], w))).map(([gx, gy, r, c, o]) => `<ellipse cx="${f1(gx)}" cy="${f1(gy)}" rx="${f1(r)}" ry="${f1(r * 0.78)}" fill="url(#gl${colors.indexOf(c)})" opacity="${o}" style="mix-blend-mode:screen"/>`).join('');
    const all = `<rect width="${W}" height="${H}" fill="none"/>`; // so the filters cover the whole picture
    const shining = `<g filter="url(#wobble)">${all}${s.lamps.join('')}</g>`;
    return svg(`<g filter="url(#wobble)">${s.ground}${s.drawn}</g>${finish}
        <g style="mix-blend-mode:multiply"><rect width="${W}" height="${H}" fill="#4a5f8c"/>${light}</g>
        ${shining}<g filter="url(#halo)" opacity=".6" style="mix-blend-mode:screen">${all}${shining}</g>
        <g filter="url(#dusk)">${s.signs}</g>${frame}`, defs);
};

/** A plain picture from above, for people who prefer the satellite style. Drawn, not a photograph. */
function aerial(signs) {
    seed = 21;
    const blob = (x, y, r) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${pick(['#23382a', '#1e3226', '#2a4230', '#192b21'])}"/><circle cx="${f1(x - r * 0.25)}" cy="${f1(y - r * 0.25)}" r="${f1(r * 0.55)}" fill="#38523a" opacity=".55"/>`;
    let b = `<rect width="${W}" height="${H}" fill="#3f5a3e"/>`;
    [[[0, 0], [400, 0], [380, 130], [150, 200], [0, 330]], [[420, 0], [1400, 0], [1400, 230], [900, 90]], [[1190, 200], [1400, 200], [1400, 700], [1290, 680]], [[0, 330], [250, 640], [300, 900], [0, 1055]], [[880, 700], [1400, 640], [1400, 1055], [1150, 900]]]
        .forEach((p, i) => { b += `<path d="${d(p)}" fill="${['#486545', '#4c6847', '#526b46', '#45613f', '#4a6644'][i]}"/>${strokes(p, '#35502f', 60, 160, `ae${i}`, 0.4 + i * 0.5)}`; });
    camps.forEach(([, p]) => { b += `<path d="${d(p)}" fill="#5a744a" stroke="#33482f" stroke-width="1.500"/>`; });
    ZONES.filter((z) => z.kind === 'parking').forEach((z) => { b += `<path d="${d(shape(z.id))}" fill="#6d7350"/>`; });
    b += `<path d="${d(shape('village-green'))}" fill="#6a8053"/><path d="${d(ARENA)}" fill="#6b7f52"/><path d="${d(EDEN)}" fill="#233a2a"/>`;
    ARENA_PATHS.forEach((p) => { b += `<path d="${curve(p)}" fill="none" stroke="#a39a78" stroke-width="4" opacity=".8"/>`; });
    ALL_ROADS.forEach((r) => { b += `<path d="${curve(r)}" fill="none" stroke="#8d8c80" stroke-width="8" stroke-linecap="round"/><path d="${curve(r)}" fill="none" stroke="#aeaca0" stroke-width="4"/>`; });
    camps.forEach(([, p]) => scatter(p, 12, 6).forEach(([x, y]) => { b += `<rect x="${f1(x)}" y="${f1(y)}" width="5" height="4" fill="${pick(['#c8c4b4', '#7d8f9a', '#a86f56', '#6d8d86', '#b9a267'])}" transform="rotate(${f1(between(-40, 40))} ${f1(x)} ${f1(y)})"/>`; }));
    [...WOODS, HILL, EDEN, ...ARENA_WOODS].forEach((w) => scatter(w, 15, 2, 0.9).filter((p) => !nearRoad(p, 12) && (w !== EDEN || STAGES.every(([, s]) => { const [x, y] = A(...s); return Math.hypot(p[0] - x, p[1] - y) > 30; }))).forEach(([x, y]) => { b += blob(x, y, between(8, 13)); }));
    STAGES.forEach(([, p, s]) => { const [x, y] = A(...p); b += `<rect x="${f1(x - 26 * s + 3)}" y="${f1(y - 30 * s + 4)}" width="${f1(52 * s)}" height="${f1(30 * s)}" rx="4" fill="#10180f" opacity=".5"/><rect x="${f1(x - 26 * s)}" y="${f1(y - 30 * s)}" width="${f1(52 * s)}" height="${f1(30 * s)}" rx="4" fill="#d9d6c9"/><path d="M${f1(x - 26 * s)} ${f1(y - 15 * s)}H${f1(x + 26 * s)}" stroke="#a9a698" stroke-width="1.500"/>`; });
    return svg(`<g filter="url(#wobble)">${b}</g><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".9"/>${finish}<rect width="${W}" height="${H}" fill="#12243a" opacity=".22"/>${signs}`);
}

// Water taps on the published 2026 arena plan, plus the toilet-and-water points on its campsite plan
const WATER = [[398, 143], [441, 176], [559, 250], [669, 296], [392, 508], [553, 491], [549, 526], [700, 571], [742, 540]].map((p) => A(...p))
    .concat([[378, 200], [417, 367], [394, 535], [496, 333], [311, 738], [522, 646], [570, 686], [707, 545], [754, 514], [846, 258], [886, 369], [947, 491], [866, 880]].map((p) => at((v) => [344.7 + 0.4436 * (290 + v[0] / 2.247), 0.4434 * (880 + v[1] / 2.247)], p)))
    .concat([[891, 264], [868, 365], [872, 480], [912, 733]].map((p) => at((v) => [344.7 + 0.4436 * (560 + v[0] / 2.247), 0.4434 * (1060 + v[1] / 2.247)], p)))
    .concat([[814, 207], [908, 231], [830, 413], [585, 510], [793, 618], [1082, 401]].map((p) => at((v) => [344.7 + 0.4436 * (600 + v[0] / 2.247), 0.4434 * (1640 + v[1] / 2.247)], p)));
const water = svg(WATER.map(([x, y]) => g(x, y, 1, `<circle r="15" fill="#fff" stroke="#0b5fa8" stroke-width="3"/><path d="M0-10Q8 0 6 5A6.500 6.500 0 0 1-6 5Q-8 0 0-10Z" fill="#1d9bf0" stroke="#0b5fa8" stroke-width="1.500"/><path d="M-3 4Q-2 7 1 7" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`)).join(''));

/** Round badge for the stage list. */
const badge = (id, lines, bg) => {
    const size = Math.min(34, 330 / Math.max(...lines.map((l) => l.length)) / 0.62), big = id === 'main-stage' ? 1.25 : 1.9;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><circle cx="150" cy="150" r="146" fill="${INK}"/><circle cx="150" cy="150" r="139" fill="#fbf0d3"/><circle cx="150" cy="150" r="130" fill="${bg}"/><clipPath id="c"><circle cx="150" cy="150" r="130"/></clipPath><g clip-path="url(#c)">${Array.from({ length: 12 }, (_, i) => `<path d="M150 160L${f1(150 + 220 * Math.cos(i * Math.PI / 6))} ${f1(160 + 220 * Math.sin(i * Math.PI / 6))}L${f1(150 + 220 * Math.cos((i + 0.5) * Math.PI / 6))} ${f1(160 + 220 * Math.sin((i + 0.5) * Math.PI / 6))}Z" fill="#fff3d6" opacity=".16"/>`).join('')}<path d="M0 176Q150 156 300 176V300H0Z" fill="#4c8a3c"/></g>${g(150, 178, big, SPRITES[id])}${sign(150, 222, lines, 'stage', size)}</svg>`;
};
const BADGES = [['main-stage', ['MAIN STAGE'], '#6b4a9c'], ['parklands', ['Parklands'], '#2f8f8c'], ['calling-out', ['Calling Out'], '#e3b23a'], ['woodlands', ['Woodlands'], '#3a6f5a'], ['chai-wallahs', ['Chai Wallahs'], '#b8577a'], ['tim-peaks', ['Tim Peaks', 'Diner'], '#5b86b8'], ['town-hall', ['The Town', 'Hall'], '#4aa3b5'], ['soapbox', ['Soapbox'], '#3568a8'], ['desert-island-disco', ['Desert Island', 'Disco'], '#e8963a'], ['roots', ['Roots'], '#7a4b8c'], ['picturehouse', ['The', 'Picturehouse'], '#46406e'], ['kids-calling', ['Kids Calling'], '#4c9a8a']];

// --- Output. Larger than the Beat-Herder maps, because the app shows this one in close-up ---
const out = `${app}public/`;
mkdirSync(`${out}area-logos/kendal-calling`, { recursive: true });
const FULL = [2800, 2110], SMALL = [2000, 1507];
const save = async (markup, name, sizes) => {
    const master = await sharp(Buffer.from(markup), { density: 72 * (FULL[0] / W) * 1.02, limitInputPixels: false }).png().toBuffer();
    for (const [folder, [w, h]] of sizes) await sharp(master).resize(w, h, { fit: 'fill' }).webp({ quality: folder ? 76 : 82, effort: 5 }).toFile(`${out}${folder}${name}`);
};
const both = [['', FULL], ['map-compressed/', SMALL]];
const main = scene({ labels: true }), plain = scene({ labels: false });
if (process.argv[2] === 'night') await save(night(main), 'Kendal Calling Map Dark.webp', both);
else await Promise.all([
    save(day(main), 'Kendal Calling Map.webp', both),
    save(night(main), 'Kendal Calling Map Dark.webp', both),
    save(aerial(main.signs), 'Kendal Calling Map Aerial.webp', both),
    save(day(plain), 'Kendal Calling Map No Icons.webp', [['map-compressed/', SMALL]]),
    save(water, 'Kendal Calling Water.webp', both),
    ...BADGES.map(([id, lines, bg]) => sharp(Buffer.from(badge(id, lines, bg))).png({ palette: true, quality: 90 }).toFile(`${out}area-logos/kendal-calling/${id}.png`)),
]);
console.log('Maps, water overlay and badges written to herd-search-vite/public');
