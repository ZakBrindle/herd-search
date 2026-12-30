// Draws the Kendal Calling maps, stage badges and water overlay. All artwork here is original: shapes and words only,
// with no festival logos or artwork. Roads and woods follow OpenStreetMap (© OpenStreetMap contributors, ODbL).
// Run: node scripts/kendal-calling/build-map.mjs   (add "night" to redraw only the night map; needs the npm packages in herd-search-vite; fonts come from Windows)
import { mkdirSync } from 'node:fs';
import { ZONES, arena, geoToMap, osm, plan, toMap } from './layout.mjs';
import { app, sharp, save, SMALL, W, H, INK, rand, between, pick, f1, d, curve, inside, edgeDistance, scatter, centre, g, tree, pine, bush, deer, shade, tent, bell, van, car, person, stall, SPRITES, sign, nearAny, strokes, wall, track, lights, lamp, TENT_GLOW, begin, lit, svg, finish, day, night } from '../map-drawing.mjs';

const at = (from, p) => { const m = toMap(from, p); return [m.x * W, m.y * H]; };
const road = (text) => osm(text).map((p) => at(plan, p));
const shape = (id) => { const z = ZONES.find((i) => i.id === id); return z.points.map((p) => at(z.from, p)); };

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
const nearRoad = (p, gap) => nearAny(ALL_ROADS, p, gap);

function scene({ labels }) {
    begin(7); const { glow, lamps } = lit();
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

/** A plain picture from above, for people who prefer the satellite style. Drawn, not a photograph. */
function aerial(signs) {
    begin(21);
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

// --- Output ---
const out = `${app}public/`;
mkdirSync(`${out}area-logos/kendal-calling`, { recursive: true });
const main = scene({ labels: true }), plain = scene({ labels: false });
if (process.argv[2] === 'night') await save(night(main, WOODS), 'Kendal Calling Map Dark.webp');
else await Promise.all([
    save(day(main), 'Kendal Calling Map.webp'),
    save(night(main, WOODS), 'Kendal Calling Map Dark.webp'),
    save(aerial(main.signs), 'Kendal Calling Map Aerial.webp'),
    // Without signs, for people who hide the labels
    save(day(plain), 'Kendal Calling Map No Icons.webp', [['map-compressed/', SMALL]]),
    save(night(plain, WOODS), 'Kendal Calling Map Dark No Labels.webp', [['map-compressed/', SMALL]]),
    save(aerial(''), 'Kendal Calling Map Aerial No Labels.webp', [['map-compressed/', SMALL]]),
    save(water, 'Kendal Calling Water.webp'),
    ...BADGES.map(([id, lines, bg]) => sharp(Buffer.from(badge(id, lines, bg))).png({ palette: true, quality: 90 }).toFile(`${out}area-logos/kendal-calling/${id}.png`)),
]);
console.log('Maps, water overlay and badges written to herd-search-vite/public');
