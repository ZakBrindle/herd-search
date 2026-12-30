// Draws the Beat-Herder day and night maps in the same style as Kendal Calling's. All artwork here is original.
// Every road, stream and stage sits where the first Beat-Herder map had it, so zones, GPS and the water and medical layers still fit.
// Run: node scripts/beat-herder/build-map.mjs   (needs the npm packages in herd-search-vite; fonts come from Windows)
import {
    app, sharp, H, HOT, INK, LAMPS, SMALL, SPRITES, TENT_GLOW, W, WARM, along, begin, bell, between, bigTop, bulbs, bush, curve, d, day, deer, edgeDistance, f1, g,
    ink, inside, lamp, lights, lit, nearAny, night, pane, person, pick, pine, rand, save, scatter, shade, shadow, sign, stall, strokes, tent, tentLamp, track, tree, wall,
} from '../map-drawing.mjs';

const parse = (text) => text.split(' ').map((p) => p.split(',').map(Number));

// --- Where things are, on the 1400 x 1055 picture ---
const ROADS = ['1400,474 1305,570 1208,665', '690,988 700,1022 712,1055', '-8,614 100,556 200,498 345,402', '1030,515 950,630 860,745 770,880 695,985 655,1000 585,985 495,1055', '445,297 560,216 700,132 735,120 768,142 840,240 910,335 940,392 1035,508 1120,590 1208,668 1310,800 1408,944'].map(parse);
const STREAMS = ['612,-6 640,38 675,75 700,100 732,116', '1406,118 1290,150 1150,165 1050,215 1000,290 960,345 962,412', '436,640 395,690 402,745 450,805 555,920 628,978', '888,640 868,690 800,790 700,915 642,972'].map(parse);
const TRACKS = [['135,556 190,610 290,660 335,705 320,755 285,805 220,905 140,1060', 7], ['0,712 50,742 180,772 285,792', 6], ['893,738 1000,790 1080,870 1170,960 1235,1060', 7], ['915,330 960,285 1000,205 1070,142 1180,112 1262,98 1330,36 1342,-6', 6], ['1262,98 1330,78 1406,40', 6], ['668,275 690,262 720,268 748,256', 5], ['700,540 760,585 800,640 770,690', 6], ['560,640 640,640 760,650 860,600 905,540', 6]].map(([t, w]) => [parse(t), w]);
const WOODS = ['350,398 448,312 560,236 640,184 648,300 720,360 800,352 890,345 872,388 720,455 600,560 470,565 405,510 362,440'].map(parse);
const ARENA = parse('400,700 470,600 600,565 720,460 880,392 930,402 1022,508 945,622 850,745 765,872 690,975 628,962 560,895 455,790');
// Glamping and Caravans both carry on past the edge of the picture. The line between them runs from the top left corner to the gap in the wall.
const CAMPS = { glamping: '-20,-12 14,18 326,404 200,470 100,528 -20,592', caravans: '44,14 596,14 640,62 690,108 560,192 445,274 346,388', west: '12,650 120,592 335,452 380,520 388,650 385,700 440,815 300,850 262,1040 12,1040', east: '1035,556 1190,700 1385,965 1385,1042 745,1042 735,985 885,765' };
const camps = Object.fromEntries(Object.entries(CAMPS).map(([k, v]) => [k, parse(v)]));
const FIELDS = [
    ['0,0 215,0 60,150 0,190', '#86ad4a', -0.7], ['215,0 420,0 250,75 60,150', '#5c9140', -0.6], ['420,0 612,0 732,116 560,216 520,130', '#7ea546', -0.6], ['0,0 25,0 345,402 0,612', '#8fb550', 0.15],
    ['612,0 800,0 960,285 912,335 768,142 732,116', '#6c9a42', 0.95], ['800,0 1000,0 1080,135 1000,205 960,285', '#86ad4a', 0.95], ['1000,0 1180,0 1262,98 1080,135', '#5f9441', 1], ['1180,0 1400,0 1400,118 1262,98', '#8fae50', 0.9],
    ['1406,118 1290,150 1150,165 1050,215 1000,290 960,345 962,412 1035,508 1208,665 1400,474', '#83ab48', 0.15], ['1208,665 1400,474 1400,940', '#94ad4d', -0.75], ['0,612 345,402 400,520 400,700 625,975 585,985 495,1055 0,1055', '#6fa042', 0.5],
    ['1035,508 1208,665 1400,940 1400,1055 712,1055 690,988', '#79a746', 0.75],
].map(([p, ...rest]) => [parse(p), ...rest]);
const nearRoad = (p, gap) => nearAny(ROADS, p, gap);
const nearWater = (p, gap) => nearAny(STREAMS, p, gap);

// --- Stages and sights, drawn around (0,0) at their base ---
const window = (x, y, w, h) => `M${x} ${y}V${y - h}H${x + w}V${y}Z`;
const shed = (x, w, h, color, roof) => `<path d="M${x} 0V${-h}H${x + w}V0Z" fill="${color}" ${ink}/><path d="M${x - 3} ${-h}L${x + w / 2} ${-h - 11}L${x + w + 3} ${-h}Z" fill="${roof}" ${ink}/>`;
const speaker = (x, y, w, h, color) => `<path d="M${x} ${y}V${y - h}H${x + w}V${y}Z" fill="${color}" ${ink}/><circle cx="${x + w / 2}" cy="${y - h / 2}" r="${Math.min(w, h) * 0.34}" fill="#221a1a" stroke="#8f8478" stroke-width="1"/>`;
Object.assign(SPRITES, {
    'bh-main-stage': `${shadow(92, 13, 2, 3)}<path d="M-88 0V-46L-60-54V0ZM88 0V-46L60-54V0Z" fill="#d9622a" ${ink}/><path d="M-86-2L-62-50M-86-22L-62-50M-72-1L-62-50M86-2L62-50M86-22L62-50M72-1L62-50" stroke="#f6d27a" stroke-width="3.4"/><path d="M-60 0V-52H60V0Z" fill="#6b4a33" ${ink}/><path d="M-47-3V-44H47V-3Z" fill="#1c1626"/><path d="M-44-44L-28-7M44-44L28-7M-15-44L-9-7M15-44L9-7" stroke="#8b5fd0" stroke-width="5" opacity=".55"/><path d="M-70-48L0-80L70-48L62-43Q0-66-62-43Z" fill="#a9b1b8" ${ink}/><path d="M-44-55L-40-60M-22-64L-19-71M22-64L19-71M44-55L40-60" stroke="#6d767e" stroke-width="2"/><circle cy="-63" r="7" fill="#e3b23a" ${ink}/><circle cy="-63" r="3" fill="#b5332c"/>${speaker(-58, -4, 10, 19, '#6a5f58')}${speaker(48, -4, 10, 19, '#6a5f58')}${speaker(-58, -23, 10, 19, '#6a5f58')}${speaker(48, -23, 10, 19, '#6a5f58')}<path d="M-64 0H64V8H-64Z" fill="#8a5b34" ${ink}/><path d="M-18-4V-13H-5V-4ZM7-4V-17H20V-4Z" fill="#c9c0d8" opacity=".8"/>`,
    fortress: `${shadow(50, 10, 2, 2)}<path d="M-30 0V-32H30V0Z" fill="#a89c90" ${ink}/><path d="M-30-32V-39H-22V-32H-14V-39H-6V-32H6V-39H14V-32H22V-39H30V-32Z" fill="#b9ada0" ${ink}/><path d="M-46 0V-50H-26V0ZM26 0V-50H46V0Z" fill="#c2b6a8" ${ink}/><path d="M-50-49L-36-74L-22-49ZM22-49L36-74L50-49Z" fill="#c8503f" ${ink}/><path d="M-11 1V-14Q0-28 11-14V1Z" fill="#3a2618" ${ink}/><path d="M-5 0V-19M0 0V-21M5 0V-19M-10-9H10" stroke="#7a6a58" stroke-width="1.1"/><path d="${window(-39, -28, 6, 10)}${window(33, -28, 6, 10)}" fill="#33302c"/><path d="M-42-8h6M-36-14h5M32-8h6M38-16h5M-24-10h6M17-22h6M-23-24h5M15-7h6" stroke="#84786c" stroke-width="1.6" stroke-linecap="round"/><path d="M-36-74V-84L-24-80L-36-77M36-74V-84L48-80L36-77" fill="#e3b23a" ${ink}/>`,
    sunrise: `${shadow(42, 8, 2, 2)}<path d="M-38 0V-8H38V0Z" fill="#8a5b34" ${ink}/><path d="M-34-8A34 34 0 0 1 34-8Z" fill="#e8963a" ${ink}/><path d="M-22-8A22 22 0 0 1 22-8Z" fill="#f6d27a" ${ink}/><path d="M0-46V-56M-20-39L-26-48M20-39L26-48M-34-24L-44-29M34-24L44-29" stroke="#e3b23a" stroke-width="4.5" stroke-linecap="round"/><path d="M-11-8V-17H11V-8Z" fill="#3568a8" ${ink}/>${speaker(-37, -8, 9, 15, '#4a4550')}${speaker(28, -8, 9, 15, '#4a4550')}`,
    launderette: `${shadow(34, 7, 2, 2)}<path d="M-28 0V-26H28V0Z" fill="#7cc4c4" ${ink}/><path d="M-31-26H31V-36H-31Z" fill="#f4ead2" ${ink}/><path d="M-22-31H22" stroke="#2f8f8c" stroke-width="3" stroke-dasharray="4 3"/>${[-15, 15].map((x) => `<path d="M${x - 9} -3V-21H${x + 9}V-3Z" fill="#fdf8ea" ${ink}/><circle cx="${x}" cy="-10.500" r="5.500" fill="#4c86bd" ${ink}/><path d="M${x - 5}-18H${x + 1}" stroke="#d6452f" stroke-width="1.600"/>`).join('')}<path d="M31-34Q44-26 56-34M56 0V-36" fill="none" ${ink}/><path d="M36-31L42-30L41-19L35-20ZM45-30L52-32L52-20L46-19Z" fill="#e07aa0" ${ink}/>`,
    'bubba-gumma': `${shadow(38, 7, 2, 2)}<path d="M-32 0V-20H32V0Z" fill="#3b2a5c" ${ink}/><path d="M-38-18Q0-46 38-18Z" fill="#c9458f" ${ink}/><path d="M-20-26Q-14-34-8-35M2-36Q14-34 22-26" stroke="#ff9ccb" stroke-width="2.5" fill="none"/><path d="M-9 0V-15H9V0Z" fill="#190f2c" ${ink}/><path d="M-26-5V-13H-15V-5ZM15-5V-13H26V-5Z" fill="#58b6d0" ${ink}/><g transform="translate(47 0)"><path d="M0 0V-14M4 0V-14" stroke="#b83a5e" stroke-width="1.6"/><path d="M-6-14Q-3-24 7-20Q13-17 8-13Q2-9-6-14Z" fill="#ff8ab4" ${ink}/><path d="M-4-17Q-10-24-4-28Q0-31-3-34" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-4-17Q-10-24-4-28Q0-31-3-34" stroke="#ff8ab4" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M-3-35L-9-32" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/></g>`,
    'smoking-tentacles': `${shadow(46, 9, 2, 2)}<path d="M-34 0V-20H34V0Z" fill="#4b3a7a" ${ink}/><path d="M-40-18Q-14-26 0-52Q14-26 40-18Z" fill="#6b4a9c" ${ink}/><path d="M-18-22Q-6-32 0-52Q6-32 18-22Z" fill="#3aa6a0" ${ink}/><path d="M-13 1V-14Q0-24 13-14V1Z" fill="#1b1230" ${ink}/>${[[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([k, n]) => { const p = n ? `M${k * 30} 0Q${k * 54}-12 ${k * 44}-30Q${k * 38}-40 ${k * 50}-44` : `M${k * 24} 2Q${k * 40} 6 ${k * 52}-6Q${k * 60}-16 ${k * 52}-20`; return `<path d="${p}" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="${p}" stroke="#9a5fb5" stroke-width="6" fill="none" stroke-linecap="round"/><path d="${p}" stroke="#e6a8ff" stroke-width="1.8" fill="none" stroke-dasharray="1 5" stroke-linecap="round"/>`; }).join('')}`,
    campfire: `${shadow(52, 17, 0, 2)}<ellipse cy="0" rx="56" ry="20" fill="#a98a52" opacity=".75"/>${Array.from({ length: 13 }, (_, i) => `<ellipse cx="${f1(25 * Math.cos(i * Math.PI / 6.5))}" cy="${f1(2 + 10 * Math.sin(i * Math.PI / 6.5))}" rx="6" ry="4.500" fill="#9c9084" ${ink}/>`).join('')}<path d="M-17 5L15-4M-15-4L17 5" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M-17 5L15-4M-15-4L17 5" stroke="#8a5b34" stroke-width="5" stroke-linecap="round"/><path d="M-15 1Q-22-14-9-26Q-8-16-3-14Q-7-34 6-48Q5-32 14-22Q23-10 14 1Q0 7-15 1Z" fill="#e8592c" ${ink}/><path d="M-8 1Q-11-9-2-16Q1-24 4-29Q5-17 9-11Q12-3 8 1Q0 4-8 1Z" fill="#ffc94a"/>${[[-50, -8, 1], [48, -8, -1], [-40, 14, 1], [42, 15, -1]].map(([x, y]) => `<path d="M${x - 13} ${y}H${x + 13}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${x - 13} ${y}H${x + 13}" stroke="#8a5b34" stroke-width="6" stroke-linecap="round"/>`).join('')}`,
    town: `${shadow(58, 9, 2, 2)}${shed(-54, 30, 20, '#b5452f', '#6b3a24')}${shed(-20, 26, 24, '#d9a24a', '#7a4f2c')}${shed(12, 24, 17, '#4a8f8c', '#2c5f5d')}<path d="M40 0V-20L50-32L60-20V0Z" fill="#ead9b5" ${ink}/><path d="M36-19L50-34L64-19" fill="none" stroke="${INK}" stroke-width="5"/><path d="M36-19L50-34L64-19" fill="none" stroke="#8f5a3a" stroke-width="2.600"/><path d="M50-34V-46M46-42H54" ${ink}/><path d="${window(-43, 0, 9, 12)}${window(-11, 0, 8, 13)}${window(20, 0, 8, 11)}${window(46, 0, 8, 12)}" fill="#3a2114" ${ink}/><path d="M-52-15H-26V-20H-52ZM-18-18H4V-24H-18Z" fill="#fff4d8" ${ink}/><path d="M-48-17.500H-30M-14-21H0" stroke="#8a3a2c" stroke-width="1.500"/>`,
    garage: `${shadow(46, 9, 2, 2)}<path d="M-40 0V-28H40V0Z" fill="#d1467c" ${ink}/><path d="M-44-28H44V-37H-44Z" fill="#3aa6b0" ${ink}/><path d="M-30-32.500H30" stroke="#fff4d8" stroke-width="3" stroke-dasharray="5 3"/><path d="M-24 0V-22H24V0Z" fill="#3a2a40" ${ink}/><path d="M-24-17H24M-24-12H24" stroke="#6a5a70" stroke-width="1.400"/><path d="M-26-37V-43L-19-45L-12-53H9L18-45L28-43V-37Z" fill="#e3b23a" ${ink}/><path d="M-13-45L-9-51H-2V-45ZM1-45V-51H7L13-45Z" fill="#33454d"/><circle cx="-15" cy="-37" r="4.500" fill="#2c211b"/><circle cx="16" cy="-37" r="4.500" fill="#2c211b"/><circle cx="-15" cy="-37" r="1.700" fill="#cfc5b0"/><circle cx="16" cy="-37" r="1.700" fill="#cfc5b0"/>`,
    waterfall: `${shadow(42, 10, 2, 3)}<path d="M-40 2L-38-22L-28-36L-24-52L-8-60L10-58L24-50L28-34L39-20L41 2Z" fill="#7d7468" ${ink}/><path d="M-38-22L-24-24L-28-36M-36-8L-20-10M28-34L20-26L39-20M22-10L38-8M-24-52L-14-46M24-50L15-45" ${ink} fill="none"/><path d="M-11-58Q0-62 11-57L10-40L15-38L14-20L20-18L19 3H-19L-20-17L-13-20L-14-38L-9-41Z" fill="#8fd0e0" ${ink}/><path d="M-5-56V-42M4-56V-40M-9-36V-22M0-37V-20M8-35V-22M-14-14V0M-5-16V0M5-15V0M14-13V0" stroke="#f2fbff" stroke-width="2.200" stroke-linecap="round"/><ellipse cy="4" rx="27" ry="7" fill="#8fd0e0" ${ink}/><path d="M-17 4q4-4 8 0q4-4 8 0q4-4 8 0q4-4 8 0" stroke="#fff" stroke-width="1.800" fill="none"/><path d="M-39-24Q-34-34-26-31M27-32Q36-33 39-23" stroke="#4e8a3c" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    'toil-trees': `${shadow(56, 10, 2, 3)}<path d="M-46 0V-6H46V0Z" fill="#8a5b34" ${ink}/><path d="M-34-6V-40H34V-6Z" fill="#241a2a" ${ink}/><path d="M-30-40L-16-6M30-40L16-6M0-40V-6" stroke="#e8963a" stroke-width="6" opacity=".5"/><path d="M-42-6L-36-58L-30-6ZM42-6L36-58L30-6Z" fill="#7a4d2a" ${ink}/><path d="M-48-46L0-64L48-46L42-39L0-54L-42-39Z" fill="#c9562f" ${ink}/><circle cy="-34" r="9" fill="#d5dde4" ${ink}/><path d="M-9-34H9M-7-39H7M-7-29H7M0-43V-25M-5-42Q-8-34-5-26M5-42Q8-34 5-26" stroke="#7d8b99" stroke-width=".900" fill="none"/><path d="M0-54V-43" ${ink}/>${speaker(-54, 0, 11, 16, '#4a4550')}${speaker(43, 0, 11, 16, '#4a4550')}`,
    'the-snug': `${shadow(42, 8, 2, 2)}<path d="M-34 0V-22H34V0Z" fill="#8a5a34" ${ink}/><path d="M-27-22V0M-19-22V0M19-22V0M27-22V0" stroke="#5f3b20" stroke-width="1.300"/><path d="M-42-20L-26-38H28L42-20Z" fill="#4a3324" ${ink}/><path d="M-32-29H34" stroke="#2f1f15" stroke-width="1.300"/><path d="M-10 0V-18H10V0Z" fill="#d98a3a" ${ink}/><path d="M0 0V-18" ${ink}/><path d="M-29-7V-16H-17V-7ZM17-7V-16H29V-7Z" fill="#ffd777" ${ink}/><path d="M-22-38V-48H-15V-38" fill="#8f8478" ${ink}/>`,
    bushrocker: `${shadow(40, 8, 2, 2)}${[['#b5332c', -44], ['#e3b23a', -22], ['#3f8f56', 0]].map(([c, y]) => [-32, -10.500, 11].map((x) => speaker(x, y, 21, 22, c)).join('')).join('')}<path d="M-36-66H36V-72H-36Z" fill="#6b4527" ${ink}/><path d="M-20-72V-84L-6-80L-20-76M20-72V-84L34-80L20-76" fill="#e3b23a" ${ink}/>`,
    'working-mens': `${shadow(50, 10, 2, 2)}<path d="M-44 0V-26H44V0Z" fill="#a8452f" ${ink}/><path d="M-44-17H44M-44-8H44M-36-26V-17M-22-17V-8M-36-8V0M22-17V-8M36-26V-17M36-8V0" stroke="#7c2f22" stroke-width="1"/><path d="M-50-25L-32-46H32L50-25Z" fill="#4a5058" ${ink}/><path d="M-26-26H26V-40H-26Z" fill="#f6ecd2" ${ink}/><path d="M-20-35H20M-14-30H14" stroke="#b5332c" stroke-width="2"/><path d="M-17 2V-20H17V2Z" fill="#4a1f28" ${ink}/><path d="M-17-20Q-15-6-6 2H-17ZM17-20Q15-6 6 2H17Z" fill="#fdf5e2" ${ink}/><path d="${window(-38, -5, 13, 11)}${window(25, -5, 13, 11)}" fill="#ffd777" ${ink}/><path d="M34-40V-53H41V-34Z" fill="#8f5a3a" ${ink}/>`,
    'the-ring': `${shadow(56, 21, 0, 3)}<ellipse cy="-6" rx="54" ry="22" fill="#b98a55" ${ink}/><ellipse cy="-6" rx="46" ry="17" fill="#d2ab6c"/>${Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 2 * Math.PI, x = 54 * Math.cos(a), y = -6 + 22 * Math.sin(a); return `<path d="M${f1(x)} ${f1(y)}v-9" stroke="${INK}" stroke-width="4"/><path d="M${f1(x)} ${f1(y)}v-9" stroke="#9a6538" stroke-width="2"/>`; }).join('')}<ellipse cy="-14" rx="54" ry="22" fill="none" stroke="${INK}" stroke-width="3.600"/><ellipse cy="-14" rx="54" ry="22" fill="none" stroke="#c98f4e" stroke-width="1.800"/>${speaker(-44, -14, 13, 24, '#d9622a')}${speaker(31, -14, 13, 24, '#d9622a')}<path d="M-14-12V-26H14V-12Z" fill="#2c4a5c" ${ink}/><path d="M-10-20H10" stroke="#f6d27a" stroke-width="3" stroke-dasharray="4 2"/>`,
    factory: `${shadow(58, 10, 2, 2)}<path d="M-52 0V-24Q-32-48-12-24V0Z" fill="#8f8a80" ${ink}/><path d="M-12 0V-24H52V0Z" fill="#b98a55" ${ink}/><path d="M-32-41H42Q50-36 54-23H-12Q-18-36-32-41Z" fill="#c9562f" ${ink}/><path d="M-16-38L0-24M2-40L16-24M20-40L33-24" stroke="#8f3a20" stroke-width="1.600"/><path d="M-43 0V-21Q-32-32-21-21V0Z" fill="#2a1a16" ${ink}/><path d="${window(-3, -6, 11, 10)}${window(16, -6, 11, 10)}${window(35, -6, 11, 10)}" fill="#33454d" ${ink}/><path d="M34-40V-60H42V-36Z" fill="#a8452f" ${ink}/><path d="M38-64q-6-6 0-11q6-5 1-11" stroke="#e9e6dd" stroke-width="4" fill="none" opacity=".85" stroke-linecap="round"/><path d="M-66 1V-10H-54V1ZM-60-9V-20H-48V-9Z" fill="#e3c25a" ${ink}/>`,
    pizza: `${shadow(34, 8, 2, 3)}<path d="M-30 0V-22Q-30-27-24-27H18Q27-26 30-11V0Z" fill="#d9822c" ${ink}/><path d="M-30-10H29" stroke="#f6ecd2" stroke-width="4"/><path d="M-8-13V-23H8V-13ZM12-13V-23H18Q23-22 25-13Z" fill="#33454d" ${ink}/><path d="M-32-6V-23Q-22-37-12-23V-6Z" fill="#a89c90" ${ink}/><path d="M-27-8V-17Q-22-24-17-17V-8Z" fill="#ff9a4a" ${ink}/><path d="M-25-29V-48H-19V-29Z" fill="#8f8478" ${ink}/><path d="M-22-52q-6-5 0-10q6-4 1-10" stroke="#e9e6dd" stroke-width="4" fill="none" opacity=".85" stroke-linecap="round"/><circle cx="-14" cy="1" r="5" fill="#2c211b"/><circle cx="17" cy="1" r="5" fill="#2c211b"/>`,
    motorhome: `${shadow(31, 7, 0, 3)}<path d="M-28 0V-26Q-28-29-25-29H22Q28-29 28-23L22-17L30-9V0Z" fill="#f4f1e8" ${ink}/><path d="M-28-9H29.500V-5H-28Z" fill="var(--c)"/><path d="M16-16H22L28-9H16Z" fill="#33454d" ${ink}/><path d="M-23-23H-12V-14H-23ZM2-23H11V-14H2Z" fill="#4d6d7a" ${ink}/><path d="M-8 0V-23H-1V0Z" fill="#ddd8ca" ${ink}/><path d="M14-25H25V-21H14Z" fill="#4d6d7a"/><circle cx="-17" cy="1" r="4.500" fill="#2c211b"/><circle cx="20" cy="1" r="4.500" fill="#2c211b"/><circle cx="-17" cy="1" r="1.700" fill="#cfc5b0"/><circle cx="20" cy="1" r="1.700" fill="#cfc5b0"/>`,
    caravan: `${shadow(26, 6, 0, 3)}<path d="M20-3L32-1V2" fill="none" stroke="${INK}" stroke-width="2.600"/><path d="M-22-1V-18Q-22-25-14-25H12Q21-24 22-10V-1Z" fill="#fbf8ef" ${ink}/><path d="M-22-8H22V-4H-22Z" fill="var(--c)"/><path d="M-17-20H-7V-12H-17ZM8-20H14Q17-18 18-12H8Z" fill="#4d6d7a" ${ink}/><path d="M-4-1V-20H4V-1Z" fill="#e6e0d0" ${ink}/><circle cx="-2" cy="1" r="4.500" fill="#2c211b"/><circle cx="-2" cy="1" r="1.700" fill="#cfc5b0"/>`,
    'pink-tent': bigTop('#d63a78', '#ff9ccb'),
});

// --- What shines at night ---
const beams = (pts, color, base = -6) => pts.map(([x, y, w]) => `<path d="M${x} ${y}L${x - w} ${base}H${x + w}Z" fill="${color}" opacity=".5"/>`).join('');
Object.assign(LAMPS, {
    'bh-main-stage': `<path d="M-47-3V-44H47V-3Z" fill="url(#screen)"/>${[-33, -11, 11, 33].map((x) => `<path d="M${x}-44L${x - 10}-3H${x + 10}Z" fill="#fff" opacity=".2"/>`).join('')}<path d="M-23-33H23V-19H-23Z" fill="#ffd9f4" opacity=".55"/><path d="M-16-3V-12M0-3V-14M16-3V-12" stroke="#1a0f2a" stroke-width="4.500" stroke-linecap="round"/><path d="M-16-16V-16M0-18V-18M16-16V-16" stroke="#1a0f2a" stroke-width="5" stroke-linecap="round"/>${bulbs(along(11, (t) => [-43 + 86 * t, -43]), '#fff', 1.6)}${bulbs(along(11, (t) => [-66 + 132 * t, -50 - 29 * (1 - Math.abs(2 * t - 1))]), WARM, 1.5)}`,
    fortress: `${pane(`${window(-39, -28, 6, 10)}`)}${pane(window(33, -28, 6, 10))}${pane('M-11 1V-14Q0-28 11-14V1Z', '#ff9a6a')}${bulbs(along(8, (t) => [-26 + 52 * t, -33]))}`,
    sunrise: `<path d="M-22-8A22 22 0 0 1 22-8Z" fill="#ffd257"/><path d="M-12-8A12 12 0 0 1 12-8Z" fill="${HOT}"/>${bulbs(along(13, (t) => [-34 * Math.cos(t * Math.PI), -8 - 34 * Math.sin(t * Math.PI)]), HOT, 1.6)}<path d="M-11-8V-17H11V-8Z" fill="#2a1a3a"/>`,
    launderette: `<path d="M-31-26H31V-36H-31Z" fill="#d8fbff" stroke="${INK}" stroke-width="1.400"/><path d="M-22-31H22" stroke="#2f8f8c" stroke-width="3" stroke-dasharray="4 3"/>${[-15, 15].map((x) => `<circle cx="${x}" cy="-10.500" r="5" fill="#8ff0ff"/><circle cx="${x}" cy="-10.500" r="2" fill="#fff"/>`).join('')}`,
    'bubba-gumma': `${pane('M-9 0V-15H9V0Z', '#ff6fc0')}${pane(window(-26, -5, 11, 8), '#6fe6ff')}${pane(window(15, -5, 11, 8), '#6fe6ff')}${bulbs(along(11, (t) => [-36 + 72 * t, -19 - 14 * Math.sin(t * Math.PI)]), '#ff9fe0', 1.6)}<path d="M43-17Q37-24 43-28Q47-31 44-34M41-14Q44-24 54-20Q60-17 55-13Q49-9 41-14Z" fill="none" stroke="#ff8ad0" stroke-width="2.200" stroke-linecap="round"/>`,
    'smoking-tentacles': `${pane('M-13 1V-14Q0-24 13-14V1Z', '#b06bff')}${bulbs(along(9, (t) => [-38 + 76 * t, -18]), '#9af5e6')}${bulbs([[50, -44], [-50, -44], [-52, -20], [52, -20]], '#e6a8ff', 2.4)}`,
    campfire: '<path d="M-15 1Q-22-14-9-26Q-8-16-3-14Q-7-34 6-48Q5-32 14-22Q23-10 14 1Q0 7-15 1Z" fill="#ff7a30"/><path d="M-8 1Q-11-9-2-16Q1-24 4-29Q5-17 9-11Q12-3 8 1Q0 4-8 1Z" fill="#fff0a0"/>',
    town: `${[window(-43, 0, 9, 12), window(-11, 0, 8, 13), window(20, 0, 8, 11), window(46, 0, 8, 12)].map((w) => pane(w)).join('')}${bulbs(along(14, (t) => [-54 + 112 * t, -25 + 3 * Math.sin(t * 20)]))}`,
    garage: `${pane('M-24 0V-22H24V0Z', '#ff8ac0')}<path d="M-24-15H24M-24-8H24" stroke="#8a3a6c" stroke-width="1.400"/><path d="M-30-32.500H30" stroke="${HOT}" stroke-width="3" stroke-dasharray="5 3"/>${bulbs([[28, -41], [-26, -41]], '#fff', 2.2)}`,
    waterfall: '<path d="M-11-58Q0-62 11-57L10-40L15-38L14-20L20-18L19 3H-19L-20-17L-13-20L-14-38L-9-41Z" fill="#7fd8ff" opacity=".7"/><path d="M-5-56V-42M4-56V-40M-9-36V-22M0-37V-20M8-35V-22M-14-14V0M-5-16V0M5-15V0M14-13V0" stroke="#f2fbff" stroke-width="2.200" stroke-linecap="round"/>',
    'toil-trees': `<path d="M-30-6V-38H30V-6Z" fill="#7a3a1a"/>${beams([[0, -34, 9], [-20, -40, 9], [20, -40, 9]], '#ffd27a')}<circle cy="-34" r="8" fill="#fff3d0"/><path d="M-6-34H6M-5-38H5M-5-30H5M-3-41V-27M3-41V-27" stroke="#c98a4a" stroke-width=".900"/>${bulbs(along(11, (t) => [-46 + 92 * t, -43 - 16 * (1 - Math.abs(2 * t - 1))]))}`,
    'the-snug': `${pane(window(-29, -7, 12, 9))}${pane(window(17, -7, 12, 9))}${pane('M-10 0V-18H10V0Z', '#ffbe62')}${bulbs(along(10, (t) => [-40 + 80 * t, -19]))}`,
    bushrocker: `${bulbs(along(10, (t) => [-34 + 68 * t, -69]), HOT, 1.7)}${[['#ff8f7a', -55], ['#ffe27a', -33], ['#8dffb0', -11]].map(([c, y]) => [-21.5, 0, 21.5].map((x) => `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${c}" stroke-width="1.800"/>`).join('')).join('')}`,
    'working-mens': `${pane('M-26-26H26V-40H-26Z', HOT)}<path d="M-20-35H20M-14-30H14" stroke="#b5332c" stroke-width="2"/>${pane(window(-38, -5, 13, 11))}${pane(window(25, -5, 13, 11))}<path d="M-9-1V-19H9V-1Z" fill="#ff9a7a"/>${bulbs(along(11, (t) => [-48 + 96 * t, -24]))}`,
    'the-ring': `${bulbs(along(27, (t) => [54 * Math.cos(t * 2 * Math.PI), -14 + 22 * Math.sin(t * 2 * Math.PI)]), HOT, 1.5)}<path d="M-14-12V-26H14V-12Z" fill="#ffb84c" stroke="${INK}" stroke-width="1.400"/>`,
    factory: `${pane('M-43 0V-21Q-32-32-21-21V0Z', '#ffb055')}${[-3, 16, 35].map((x) => pane(window(x, -6, 11, 10))).join('')}${bulbs(along(12, (t) => [-10 + 62 * t, -23]))}`,
    pizza: `${pane('M-27-8V-17Q-22-24-17-17V-8Z', '#ff9a4a')}${pane(window(-8, -13, 16, 10))}`,
    motorhome: `${pane('M-23-23H-12V-14H-23Z')}${pane('M2-23H11V-14H2Z')}`,
    caravan: `${pane('M-17-20H-7V-12H-17Z')}${pane('M8-20H14Q17-18 18-12H8Z')}`,
    'pink-tent': tentLamp('#ff8ac0'),
});

// [sprite, x, y, size, sign, sign offset, letter size, light colour, light reach]. The sign stands where the first map had the badge.
const SIGHTS = [
    ['bh-main-stage', 702, 752, 1.12, ['MAIN STAGE'], [0, 27], 23, '#b06bff', 95],
    ['fortress', 857, 142, 0.92, ['Fortress'], [0, 17], 17, '#ff8a5c', 52],
    ['sunrise', 1032, 108, 0.86, ['Sunrise'], [0, 14], 15, '#ffb84c', 50],
    ['launderette', 1112, 178, 0.78, ['Launderette'], [0, 14], 14, '#7ae0f0', 42],
    ['bubba-gumma', 1022, 246, 0.84, ['Bubba Gumma'], [0, 14], 14, '#ff6fc0', 48],
    ['smoking-tentacles', 1284, 244, 0.92, ['Smoking', 'Tentacles'], [0, 23], 15, '#b06bff', 54],
    ['campfire', 1180, 308, 0.96, ['Campfire'], [0, 27], 15, '#ff8a3c', 88],
    ['big-wheel', 1056, 414, 0.98, ['Ferris Wheel'], [0, 14], 14, '#ffe27a', 58],
    ['town', 686, 216, 0.84, ['Town'], [0, 15], 17, '#ffcf7a', 52],
    ['waterfall', 786, 300, 0.82, ['Waterfall'], [0, 17], 14, '#5cc8ff', 46],
    ['garage', 672, 338, 0.84, ['Garage'], [0, 15], 16, '#ff6fb0', 48],
    ['toil-trees', 488, 436, 1.12, ['Toil Trees'], [0, 17], 18, '#ffa84c', 74],
    ['the-snug', 664, 532, 0.92, ['The Snug'], [0, 15], 15, '#ffb84c', 46],
    ['bushrocker', 512, 618, 0.86, ['Bushrocker Hi-Fi'], [0, 14], 14, '#c8f07a', 48],
    ['working-mens', 785, 624, 0.92, ['Working', 'Mens Club'], [0, 22], 14, '#ff8a6a', 50],
    ['the-ring', 924, 518, 0.88, ['The Ring'], [0, 27], 16, '#ffb84c', 54],
    ['factory', 512, 950, 0.98, ['The Factory'], [0, 17], 17, '#ff9a4c', 54],
    ['pizza', 455, 734, 0.9, null, null, 0, '#ff9a4c', 40],
];
const STALLS = [[746, 474, '#d6452f'], [806, 446, '#e3b23a'], [866, 414, '#d6452f'], [592, 584, '#3568a8'], [504, 790, '#2f8f8c'], [712, 486, '#2f8f8c']];
const CAMP_SIGNS = [[94, 416, 'Glamping', 19], [330, 158, 'Caravans', 21], [153, 762, 'Camping', 21], [932, 952, 'Camping', 21]];
const ARENA_WORDS = ['Town', 'Waterfall', 'Campfire', 'Ferris Wheel', 'The Snug'];
const signBox = SIGHTS.filter((s) => s[4]).map(([, x, y, , lines, off, size]) => [x + off[0], y + off[1], Math.max(...lines.map((l) => l.length)) * size * 0.3 + 10, lines.length * size * 0.54 + 6])
    .concat(CAMP_SIGNS.map(([x, y, t, size]) => [x, y, t.length * size * 0.3 + 12, size * 0.54 + 9]));

// Open ground on the real site: no trees or bushes along the top, down the Glamping and Caravans line, or in the fields on the right
const OPEN_GROUND = [parse('-50,-50 1240,-50 1240,105 -50,105'), parse('-50,-50 90,-50 350,350 330,400 290,390 60,130'),
    parse('1360,170 1450,170 1450,790 1319,783 1257,722 1195,640 1172,558 1189,462 1227,380 1319,353')];
const BARE_SPOTS = [[956, 111], [949, 222], [1107, 287], [1330, 163], [1319, 325]]; // single trees, by where they stand
const isBare = (p) => OPEN_GROUND.some((poly) => inside(p, poly)) || BARE_SPOTS.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 34);

function scene({ labels }) {
    begin(12);
    const { glow, lamps } = lit(), sprites = [], add = (y, svg) => sprites.push([y, svg]);
    const underSign = ([x, y], below = 16) => signBox.some(([sx, sy, w, h]) => Math.abs(x - sx) < w + 6 && y > sy - h && y < sy + h + below);
    const clear = ([x, y], side = 60, up = 10, down = 58) => SIGHTS.every(([, sx, sy, s, , off]) => Math.abs(x - sx) > side * s || y < sy - down * s || y > sy + up + (off ? off[1] + 18 : 0));

    let ground = `<rect width="${W}" height="${H}" fill="#74a044"/>`;
    FIELDS.forEach(([poly, color, angle], i) => { ground += `<path d="${d(poly)}" fill="${color}"/>${strokes(poly, shade(color, 0.72), 90, 130, `fd${i}${labels}`, angle)}${strokes(poly, shade(color, 1.22), 60, 90, `fl${i}${labels}`, angle)}`; });
    FIELDS.slice(4, 8).concat([FIELDS[9]]).forEach(([poly]) => { ground += `<path d="${d(poly)}" fill="none" stroke="#2d5a26" stroke-width="7" stroke-linejoin="round" stroke-dasharray="16 3 9 4" opacity=".75"/><path d="${d(poly)}" fill="none" stroke="#5f9440" stroke-width="3" stroke-dasharray="8 8 12 6" transform="translate(-1 -2)" opacity=".8"/>`; });
    Object.values(camps).forEach((poly, i) => { ground += `<path d="${d(poly)}" fill="#7fb04a" stroke="#2f5b22" stroke-width="3" stroke-linejoin="round"/>${strokes(poly, shade('#7fb04a', 0.8), 90, 50, `ca${i}${labels}`, 0.5 + i)}`; });
    ground += `<path d="${d(ARENA)}" fill="#9dbf57" stroke="#2f5b22" stroke-width="4" stroke-linejoin="round"/>${strokes(ARENA, '#7fa445', 200, 60, `ar${labels}`, 0.15)}${strokes(ARENA, '#c3d47a', 110, 46, `al${labels}`, 0.1)}<ellipse cx="702" cy="812" rx="105" ry="42" fill="#c4b264" opacity=".7"/>`;
    WOODS.forEach((w, i) => { ground += `<path d="${d(w)}" fill="#2d5f35" stroke="#1c4224" stroke-width="3" stroke-linejoin="round"/>${strokes(w, '#1f4a2a', 120, 40, `wo${i}${labels}`, 0.2)}`; });
    ground += `<path d="${d(parse('648,184 735,136 762,156 895,340 800,352 720,360 648,300'))}" fill="#6fa34a"/><ellipse cx="490" cy="452" rx="74" ry="26" fill="#6b8f45"/>`;
    STREAMS.forEach((s) => { const p = curve(s); ground += `<path d="${p}" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round" opacity=".85"/><path d="${p}" fill="none" stroke="#5fa3b5" stroke-width="10.500" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#b9e2ea" stroke-width="2" stroke-dasharray="14 12 7 16" transform="translate(-1 -1)" opacity=".9"/>`; });
    TRACKS.forEach(([p, w]) => { ground += track(p, w); });
    ROADS.forEach((r) => { ground += wall(r, 12); });

    // Trees. Those on bare ground are still worked out and then left out, so that everything else on the map stays where it is
    const plant = (x, y, svg) => { if (!isBare([x, y])) add(y, svg); };
    const wood = (poly, gap, pines, s) => scatter(poly, gap, 3).filter((p) => !nearRoad(p, 15) && clear(p, 56, 14, 14) && !(labels && underSign(p, 22))).forEach(([x, y]) => add(y, (rand() < pines ? pine : tree)(x, y, between(s * 0.85, s * 1.15))));
    wood(WOODS[0], 23, 0.45, 1.02);
    [[560, 200], [585, 180], [608, 168], [632, 150], [538, 222], [662, 132], [742, 205], [835, 275], [848, 330], [728, 310], [598, 250], [614, 300]].forEach(([x, y], i) => { if (clear([x, y], 50, 8, 8)) add(y, (i < 6 ? pine : tree)(x, y, between(0.85, 1.1))); });
    // A loose hedge between Glamping and Caravans
    [[62, 62], [104, 114], [142, 162], [186, 218], [228, 270], [272, 324], [312, 370]].forEach(([x, y], i) => plant(x, y, i % 2 ? bush(x, y, 1.15) + bush(x + 12, y + 10, 0.85) : tree(x, y, between(0.8, 1))));
    [[90, 32], [212, 30], [338, 34], [470, 30], [572, 40]].forEach(([x, y]) => plant(x, y, tree(x, y, between(1, 1.2))));
    [[34, 726], [52, 770], [30, 838], [66, 872], [38, 920]].forEach(([x, y]) => add(y, tree(x, y, between(1.1, 1.4))));
    scatter([[14, 24], [1386, 24], [1386, 1036], [14, 1036]], 66).filter((p) => !nearRoad(p, 26) && !nearWater(p, 22) && !nearAny(TRACKS.map((t) => t[0]), p, 18) && clear(p, 78, 24, 66) && !underSign(p, 40) && [...Object.values(camps), ARENA, ...WOODS, parse('640,180 735,125 900,345 720,365')].every((b) => !inside(p, b) && edgeDistance(p, b) > 18))
        .forEach(([x, y], i) => (i % 6 === 1 ? (_, at, svg) => add(at, svg) : plant)(x, y, i % 6 === 1 ? deer(x, y, 0.95) + deer(x + 24, y + 7, 0.8) : i % 6 === 4 ? bush(x, y, 1) + bush(x + 15, y + 4, 0.75) : (rand() < 0.25 ? pine : tree)(x, y, between(0.95, 1.35))));
    [[1196, 148], [1300, 170], [958, 322], [1216, 640], [640, 88]].forEach(([x, y]) => plant(x, y, bush(x, y, 1.1)));

    // Camps
    const camp = (id, gap, draw, size) => scatter(camps[id], gap, 12).filter((p) => !nearRoad(p, 18) && !nearWater(p, 16) && !nearAny(TRACKS.map((t) => t[0]), p, 13) && clear(p, 70, 30, 70) && !(labels && underSign(p))).forEach(([x, y]) => {
        add(y, draw(x, y, between(...size)));
        if (rand() < 0.45) glow.push([x, y - 6, TENT_GLOW, pick(['#ffd9a0', '#ffc98a', '#ffe6b8', '#ffdcb0']), 0.95]);
    });
    camp('glamping', 47, bell, [1.05, 1.3]);
    scatter(camps.caravans, 47, 20, 0.8).filter((p) => p[1] > 52 && !nearRoad(p, 34) && !nearWater(p, 34) && !(labels && underSign(p, 30))).forEach(([x, y]) => {
        const id = rand() < 0.6 ? 'motorhome' : 'caravan', s = between(0.82, 0.96), stripe = pick(['#3568a8', '#d6452f', '#2f8f8c', '#e07a2c', '#6b4a9c', '#3f8f56']);
        add(y, g(x, y, s, SPRITES[id].replace('var(--c)', stripe)));
        if (rand() < 0.6) { lamp(id, x, y, s); glow.push([x, y - 8, 30, '#ffdc9a', 0.8]); }
    });
    camp('west', 27, tent, [0.82, 1.02]);
    camp('east', 27, tent, [0.82, 1.02]);

    // Arena
    SIGHTS.forEach(([id, x, y, s, , , , color, r]) => { add(y, g(x, y, s, SPRITES[id])); lamp(id, x, y, s); glow.push([x, y - 22 * s, r * 1.1, '#fff0d8', 0.9], [x, y + 8, r * 1.9, color, 0.85]); });
    add(601, g(900, 612, 0.72, SPRITES['pink-tent'])); lamp('pink-tent', 900, 612, 0.72); glow.push([900, 600, 44, '#ff8ac0', 0.8]);
    STALLS.forEach(([x, y, c]) => { add(y, stall(x, y, 0.95, c)); lamp('stall', x, y, 0.95); glow.push([x, y - 2, 44, pick(['#ffdc9a', '#ffcf9a', '#ffe8b8']), 0.8]); });
    const crowd = (p) => { add(p[1], person(p[0], p[1], between(0.82, 1))); };
    scatter(parse('610,800 800,800 770,850 700,905 640,880'), 11, 3).filter((p) => !underSign(p, 12)).forEach(crowd);
    scatter(ARENA, 24, 13).filter((p) => !nearRoad(p, 18) && !nearWater(p, 14) && !WOODS.some((w) => inside(p, w)) && clear(p, 60, 14, 6) && !underSign(p, 12) && STALLS.every(([x, y]) => Math.abs(p[0] - x) > 17 || p[1] < y - 3 || p[1] > y + 13) && Math.hypot(p[0] - 900, p[1] - 600) > 34)
        .forEach(([x, y]) => { crowd([x, y]); if (rand() < 0.6) crowd([x + between(6, 9), y + between(-2, 3)]); });
    [[1140, 296], [1222, 298], [1150, 330], [1216, 332], [684, 246], [712, 250], [1010, 432], [1100, 430], [1076, 432]].forEach(crowd);

    // Strings of lights, where the first map had them
    ['120,560 60,470', '20,590 135,520 225,470 330,410', '735,112 800,168 860,258 915,315', '1010,468 1095,535 1190,630', '948,620 1016,532', '512,852 570,918 632,962 695,905', '726,1040 730,975 820,868', '470,470 520,472'].forEach((t) => { const p = parse(t); add(Math.max(...p.map((q) => q[1])), lights(p)); });
    // Fairy lights among the Toil Trees
    const fairy = scatter(WOODS[0], 30, 26).filter((p) => p[0] < 640);
    fairy.forEach(([x, y]) => { const turn = Math.sin(x * 12.9 + y * 78.2) * 99; lamps.push(bulbs([0, 2.2, 4.1].map((a) => [x + 13 * Math.cos(turn + a), y - 18 + 9 * Math.sin(turn + a)]), HOT, 1.5)); });

    const drawn = sprites.sort((a, b) => a[0] - b[0]).map((s) => s[1]).join('');
    const signs = labels ? SIGHTS.filter((s) => s[4]).map(([, x, y, , lines, off, size], i) => sign(x + off[0], y + off[1], lines, ARENA_WORDS.includes(lines[0]) ? 'arena' : 'stage', size, [-1.5, 1.2, -0.8][i % 3])).join('') + CAMP_SIGNS.map(([x, y, t, size], i) => sign(x, y, [t], 'campsite', size, [-1.5, 1.2, 1, 1.5][i])).join('') : '';
    return { ground, drawn, signs, glow, lamps };
}

/** Round badge for the Caravans area, used in Wrapped and on the aerial map. */
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><circle cx="150" cy="150" r="146" fill="${INK}"/><circle cx="150" cy="150" r="139" fill="#fbf0d3"/><clipPath id="c"><circle cx="150" cy="150" r="130"/></clipPath><g clip-path="url(#c)"><path d="M0 0H300V300H0Z" fill="#6fb3c9"/><circle cx="222" cy="78" r="24" fill="#f6d27a"/><path d="M0 142Q80 104 160 138T300 120V300H0Z" fill="#5f9441"/><path d="M0 182Q150 164 300 182V300H0Z" fill="#7fb04a"/></g>${g(196, 172, 1.7, SPRITES.caravan.replace('var(--c)', '#2f8f8c'))}${g(112, 196, 2.3, SPRITES.motorhome.replace('var(--c)', '#d6452f'))}${sign(150, 238, ['Caravans'], 'campsite', 34)}</svg>`;

const main = scene({ labels: true }), plain = scene({ labels: false });
const small = [['map-compressed/', SMALL]];
await sharp(Buffer.from(badge)).png({ palette: true, quality: 90 }).toFile(`${app}public/area-logos/Caravans.png`);
await Promise.all([
    save(day(main), 'Beat-Herder Map.webp'),
    save(night(main, WOODS), 'Beat-Herder Map Dark.webp'),
    // Without signs, for people who hide the labels
    save(day(plain), 'Beat-Herder Map No Labels.webp', small),
    save(night(plain, WOODS), 'Beat-Herder Map Dark No Labels.webp', small),
]);
console.log('Beat-Herder day and night maps written to herd-search-vite/public');
