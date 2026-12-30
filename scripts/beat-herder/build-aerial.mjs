// Draws the Beat-Herder "Aerial" map style. It replaced a Google satellite picture the app had no licence for.
// Fields, roads and woods follow the app's own cartoon map, so zones and GPS line up with both. No imagery is used.
// Run: node scripts/beat-herder/build-aerial.mjs   (needs the npm packages in herd-search-vite)
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../../herd-search-vite/', import.meta.url));
const sharp = createRequire(`${app}package.json`)('sharp');
const W = 1400, H = 1055;

let seed = 11;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const between = (a, b) => a + rand() * (b - a);
const pick = (list) => list[Math.floor(rand() * list.length)];
const n = (v) => v.toFixed(1);
const parse = (text) => text.split(' ').map((p) => p.split(',').map(Number));
const line = (pts, close) => `M${pts.map((p) => p.join(' ')).join('L')}${close ? 'Z' : ''}`;
const inside = ([x, y], poly) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
};
const distance = ([x, y], pts) => Math.min(...pts.slice(1).map((b, i) => {
    const a = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}));

// Positions on the 1400 x 1055 cartoon map
const ROADS = ['0,612 345,402', '445,297 700,132 735,122 768,142 905,335 932,400 1035,508 1205,665 1310,800 1400,935', '1205,665 1400,470', '1035,508 860,750 695,985 655,1008 585,985 495,1055', '690,985 710,1055'].map(parse);
const STREAMS = ['615,0 660,60 735,118', '1400,118 1290,150 1150,165 1050,215 1000,290 960,345 965,410'].map(parse);
const HEDGES = ['400,695 560,560 640,520', '400,695 470,800 560,890 625,965', '870,650 890,690 760,860', '0,820 60,1055', '345,402 400,520', '1400,170 1180,400 1205,665'].map(parse);
const WOODS = ['350,395 445,310 700,148 750,140 890,340 860,385 720,455 600,560 470,560 405,510 360,440', '868,462 925,440 985,475 990,545 925,585 865,550'].map(parse);
const FIELDS = [
    ['0,0 615,0 735,118 445,297 345,402 0,612', '#4a6645', 0.5], ['615,0 1400,0 1400,118 1150,165 960,345 905,335 768,142 735,118', '#526a46', 2.2],
    ['1400,118 1150,165 960,345 932,400 1035,508 1205,665 1400,470', '#5a7048', 0.2], ['0,612 345,402 400,520 400,695 625,965 495,1055 0,1055', '#4c6b47', 0.9],
    ['400,695 560,560 880,385 1035,508 860,750 695,985 625,965', '#5f7a4c', 0.5], ['1035,508 1205,665 1400,935 1400,1055 710,1055 695,985', '#4f6e48', 2.3], ['1205,665 1400,470 1400,935', '#5c6b47', 2.4],
].map(([p, ...rest]) => [parse(p), ...rest]);
const CAMPS = [['20,640 330,455 385,530 385,690 560,905 480,1000 20,1000', ['#c8c4b4', '#7d8f9a', '#a86f56', '#6d8d86', '#b9a267', '#7f6f9a'], 17], ['1035,560 1180,680 1350,930 1350,1035 740,1035 730,985 880,765', ['#c8c4b4', '#7d8f9a', '#a86f56', '#6d8d86', '#b9a267', '#7f6f9a'], 17], ['0,15 14,15 326,404 200,470 100,528 0,585', ['#d8cfb4', '#cabf9f', '#e2dac2'], 40], ['50,16 596,16 690,108 560,192 445,274 346,385', ['#f1eee4', '#e4e0d2', '#d6dadb', '#ece4cf'], 29]];

let body = `<rect width="${W}" height="${H}" fill="#55704a"/>`;
FIELDS.forEach(([poly, color, angle], i) => {
    let grass = '', furrows = '';
    for (let k = 0; k < 420; k++) { const l = between(15, 70), x = between(0, W), y = between(0, H), a = angle + between(-0.25, 0.25); grass += `M${n(x)} ${n(y)}l${n(Math.cos(a) * l)} ${n(Math.sin(a) * l)}`; }
    for (let k = -1600; k < 1600; k += 26) { const c = Math.cos(angle), s = Math.sin(angle); furrows += `M${n(700 - s * k - c * 1200)} ${n(527 + c * k - s * 1200)}L${n(700 - s * k + c * 1200)} ${n(527 + c * k + s * 1200)}`; }
    body += `<clipPath id="f${i}"><path d="${line(poly, true)}"/></clipPath><path d="${line(poly, true)}" fill="${color}"/><g clip-path="url(#f${i})"><path d="${furrows}" stroke="#2c4029" stroke-width="3" opacity=".16"/><path d="${grass}" stroke="#2f452b" stroke-width="2" opacity=".28" stroke-linecap="round"/></g>`;
});
// Worn ground in the arena
body += '<path d="M600 640L860 460L960 560L840 740L700 880L560 800Z" fill="#7b7a50" opacity=".45" filter="url(#soft)"/>';
CAMPS.forEach(([text, colors, gap]) => {
    const poly = parse(text), spots = [];
    for (let i = 0; i < 6000 && spots.length < 700; i++) { const p = [between(0, W), between(0, H)]; if (inside(p, poly) && ROADS.every((r) => distance(p, r) > 18) && spots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > gap)) spots.push(p); }
    spots.forEach(([x, y]) => {
        const size = gap > 30 ? 15 : gap > 20 ? between(10, 12) : between(6, 9), turn = n(between(0, 180)), color = pick(colors);
        body += gap > 30
            ? `<circle cx="${n(x + 3)}" cy="${n(y + 4)}" r="${size}" fill="#16210f" opacity=".45"/><circle cx="${n(x)}" cy="${n(y)}" r="${size}" fill="${color}"/><path d="M${n(x)} ${n(y - size)}V${n(y + size)}M${n(x - size)} ${n(y)}H${n(x + size)}" stroke="#9c9273" stroke-width="1"/><circle cx="${n(x)}" cy="${n(y)}" r="2" fill="#8a7f60"/>`
            : `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})"><rect x="${n(-size + 2)}" y="${n(-size / 1.5 + 3)}" width="${n(size * 2)}" height="${n(size * 1.35)}" rx="3" fill="#16210f" opacity=".45"/><rect x="${n(-size)}" y="${n(-size / 1.5)}" width="${n(size * 2)}" height="${n(size * 1.35)}" rx="3" fill="${color}"/><path d="M0 ${n(-size / 1.5)}V${n(size / 1.5)}" stroke="#10180f" opacity=".35" stroke-width="1.4"/></g>`;
    });
});
STREAMS.forEach((s) => { body += `<path d="${line(s)}" fill="none" stroke="#25352a" stroke-width="13" stroke-linejoin="round"/><path d="${line(s)}" fill="none" stroke="#4f6f78" stroke-width="6" stroke-linejoin="round"/>`; });
ROADS.forEach((r) => { body += `<path d="${line(r)}" fill="none" stroke="#34402e" stroke-width="22" stroke-linejoin="round"/><path d="${line(r)}" fill="none" stroke="#8f8c7e" stroke-width="13" stroke-linejoin="round"/>`; });
ROADS.forEach((r) => { body += `<path d="${line(r)}" fill="none" stroke="#b3afa0" stroke-width="5" stroke-linejoin="round" opacity=".8"/>`; });
const crown = (x, y, r) => `<circle cx="${n(x + r * 0.35)}" cy="${n(y + r * 0.45)}" r="${n(r)}" fill="#0f170e" opacity=".4"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${pick(['#23382a', '#1e3226', '#2b442f', '#2f4a2c', '#1a2d22'])}"/><circle cx="${n(x - r * 0.25)}" cy="${n(y - r * 0.28)}" r="${n(r * 0.55)}" fill="#46633f" opacity=".55"/>`;
HEDGES.forEach((h) => h.slice(1).forEach((b, i) => { const a = h[i], count = Math.hypot(b[0] - a[0], b[1] - a[1]) / 9; for (let k = 0; k < count; k++) if (rand() < 0.85) body += crown(a[0] + (b[0] - a[0]) * k / count + between(-2, 2), a[1] + (b[1] - a[1]) * k / count + between(-2, 2), between(4, 8)); }));
WOODS.forEach((w) => {
    body += `<path d="${line(w, true)}" fill="#1c2c1f"/>`;
    const spots = [];
    for (let i = 0; i < 9000; i++) { const p = [between(340, 1000), between(120, 600)]; if (inside(p, w) && ROADS.every((r) => distance(p, r) > 20) && spots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 13)) spots.push(p); }
    spots.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => { body += crown(x, y, between(9, 15)); });
});
for (let i = 0; i < 26; i++) { const p = [between(10, W - 10), between(10, H - 10)]; if (ROADS.every((r) => distance(p, r) > 30)) body += crown(...p, between(8, 14)); }
// Campfire and big wheel have no loose badge layer
const wheel = `<g transform="translate(1056 375)"><circle r="46" fill="#1b1b22"/><circle r="42" fill="#f4efe0"/><g fill="none" stroke="#1b1b22" stroke-width="2.5"><path d="M-17 33L0 0L17 33"/><circle r="27"/><path d="M-27 0H27M0-27V27M-19-19L19 19M19-19L-19 19"/></g>${Array.from({ length: 8 }, (_, i) => `<circle cx="${n(27 * Math.cos(i * Math.PI / 4))}" cy="${n(27 * Math.sin(i * Math.PI / 4))}" r="4.5" fill="${['#c23b34', '#3568a8', '#e3b23a', '#2f8f8c'][i % 4]}" stroke="#1b1b22"/>`).join('')}</g>`;
const fire = `<g transform="translate(1180 285)"><circle r="54" fill="#1b1b22"/><circle r="50" fill="#e9b45c"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${n(36 * Math.cos(i * Math.PI / 6))}" cy="${n(10 + 26 * Math.sin(i * Math.PI / 6))}" r="8" fill="#80756a" stroke="#1b1b22" stroke-width="1.5"/>`).join('')}<path d="M-20 18Q-28-4-9-16Q-8-6-3-6Q-8-26 6-38Q5-22 16-12Q26 2 18 18Z" fill="#d9462b" stroke="#1b1b22" stroke-width="2"/><path d="M-10 18Q-14 4-2-2Q0-12 5-16Q6-4 11 3Q14 12 9 18Z" fill="#ffd257"/><path d="M-24 22L24 14M-24 14L24 22" stroke="#6b4527" stroke-width="6" stroke-linecap="round"/></g>`;
const svg = (inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="1709" height="1288"><defs>
<filter id="soft"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="rough" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="5"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>
<filter id="mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".009 .02" numOctaves="5" seed="9"/><feColorMatrix values="0 0 0 0 .07  0 0 0 0 .12  0 0 0 0 .07  0 1.8 0 0 -.7"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .08  0 0 0 0 .1  0 0 0 0 .06  0 1.1 0 0 -.42"/></filter></defs>${inner}</svg>`);
const layers = `${app}public/map-compressed/overlay icons/`;
const badges = await Promise.all(readdirSync(layers).map(async (f) => ({ input: await sharp(layers + f).resize(1709, 1288, { fit: 'fill' }).png().toBuffer() })));
// Caravans has its own badge, drawn by build-map.mjs, so run that first
badges.push({ input: await sharp(`${app}public/area-logos/Caravans.png`).resize(168, 168).png().toBuffer(), left: 319, top: 110 });
const ground = await sharp(svg(`<g filter="url(#rough)">${body}</g><rect width="${W}" height="${H}" filter="url(#mottle)" opacity=".75"/><rect width="${W}" height="${H}" filter="url(#grain)"/>`))
    .composite([{ input: svg(wheel + fire) }]).png().toBuffer();
const master = await sharp(ground).composite(badges).png().toBuffer();
await sharp(master).webp({ quality: 85, effort: 5 }).toFile(`${app}public/Beatherder Aerial.webp`);
await sharp(master).resize(W, H, { fit: 'fill' }).webp({ quality: 80, effort: 5 }).toFile(`${app}public/map-compressed/Beatherder Aerial.webp`);
// Without the named badges, for people who hide the labels
await sharp(ground).resize(W, H, { fit: 'fill' }).webp({ quality: 80, effort: 5 }).toFile(`${app}public/map-compressed/Beatherder Aerial No Labels.webp`);
console.log('Beat-Herder aerial map written to herd-search-vite/public');
