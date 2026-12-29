// Where everything at Kendal Calling is, and how that becomes map positions.
//
// Method (December 2026): the 2026 campsite plan published by the festival was compared with OpenStreetMap roads
// (Emperor's Drive, New Road, the A6). A straight scale-and-shift lines them up to about 10-35 m, which gives the
// plan real coordinates. The arena plan is a drawing, so it was fitted to the campsite plan by its three entrances,
// outline and hatched area. That fit is looser: stage positions can be 60-100 m out.
//
// Points below are pixels in the views the plans were read from. Every point goes through real latitude and longitude.

const view = (x0, y0) => ([x, y]) => [344.7 + 0.4436 * (x0 + x / 2.247), 0.4434 * (y0 + y / 2.247)];
export const north = view(290, 880);   // main campsites
export const east = view(560, 1060);   // Emperors Fields
export const south = view(600, 1640);  // Deer Lodge and Great Plains
export const plan = ([x, y]) => [x, y]; // whole campsite plan
export const arena = ([x, y]) => [523 + 0.25 * x, 553 + 0.2 * y];

const planToGeo = ([X, Y]) => ({ lat: 54.58 + (2837 - (Y - 345) / 0.2515) / 1e5, lon: -2.76 + (2677 + (X - 537) / 0.1427) / 1e5 });
const geoToPlan = ({ lat, lon }) => [537 + ((lon + 2.76) * 1e5 - 2677) * 0.1427, 345 + (2837 - (lat - 54.58) * 1e5) * 0.2515];
/** OpenStreetMap points, written as "lat,lon" offsets from 54.58, -2.76 in 1/100000 degree. */
export const osm = (text) => text.split(' ').map((p) => { const [a, o] = p.split(',').map(Number); return geoToPlan({ lat: 54.58 + a / 1e5, lon: -2.76 + o / 1e5 }); });

const FRAME = { left: 470, right: 850, top: 335, bottom: 900 };
const nw = planToGeo([FRAME.left, FRAME.top]);
const se = planToGeo([FRAME.right, FRAME.bottom]);
const r6 = (n) => Number(n.toFixed(6));
export const BOUNDS = { north: r6(nw.lat), west: r6(nw.lon), south: r6(se.lat), east: r6(se.lon) };

// The arena holds most stages but is a small part of the site, so the picture gives it extra room.
// Each pair is [share of the real distance, share of the picture], west to east and north to south.
export const STRETCH = { x: [[0, 0], [0.329, 0.2], [0.724, 0.82], [1, 1]], y: [[0, 0], [0.407, 0.3], [0.673, 0.84], [1, 1]] };
const bend = (v, stops) => {
    let i = 1;
    while (i < stops.length - 1 && v > stops[i][0]) i++;
    const [[a, A], [b, B]] = [stops[i - 1], stops[i]];
    return A + ((v - a) / (b - a)) * (B - A);
};
export const geoToMap = ({ lat, lon }) => ({
    x: bend((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west), STRETCH.x),
    y: bend((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south), STRETCH.y),
});
export const toMap = (from, point) => geoToMap(planToGeo(from(point)));

const z = (id, name, kind, from, points) => ({ id, name, kind, position: from === arena ? 'approximate' : 'from-plan', from, points });

export const ZONES = [
    // Arena
    z('main-stage', 'Main Stage', 'stage', arena, [[512, 110], [600, 110], [600, 262], [447, 262], [470, 175]]),
    z('chai-wallahs', 'Chai Wallahs', 'stage', arena, [[602, 165], [760, 165], [760, 252], [602, 252]]),
    z('oktoberfest', 'Oktoberfest', 'stage', arena, [[447, 264], [600, 264], [600, 340], [447, 340]]),
    z('main-arena-entrance', 'Main Arena Entrance', 'entrance', arena, [[340, 290], [445, 290], [445, 385], [340, 385]]),
    z('town-hall', 'The Town Hall & Stagger Inn', 'stage', arena, [[602, 254], [752, 254], [752, 350], [602, 350]]),
    z('emperors-entrance', 'Emperors Fields Entrance', 'entrance', arena, [[754, 285], [870, 285], [870, 352], [754, 352]]),
    z('soapbox', 'Soapbox & Blind Badger', 'stage', arena, [[752, 354], [880, 354], [880, 450], [752, 450]]),
    z('arena-bars', 'Arena Food & Bars', 'arena', arena, [[477, 352], [750, 352], [750, 440], [477, 440]]),
    z('calling-out', 'Calling Out', 'stage', arena, [[330, 387], [475, 387], [475, 478], [330, 478]]),
    z('big-wheel', 'Big Wheel', 'arena', arena, [[477, 442], [565, 442], [565, 505], [477, 505]]),
    z('parklands', 'Parklands', 'stage', arena, [[567, 442], [715, 442], [715, 520], [567, 520]]),
    z('tim-peaks', 'Tim Peaks Diner', 'stage', arena, [[300, 480], [475, 480], [475, 572], [335, 572]]),
    z('green-room', 'The Green Room', 'arena', arena, [[477, 507], [565, 507], [565, 522], [625, 522], [625, 575], [477, 575]]),
    z('desert-island-disco', 'Desert Island Disco', 'stage', arena, [[627, 522], [712, 522], [712, 605], [642, 605], [627, 577]]),
    z('picturehouse', 'The Picturehouse', 'stage', arena, [[714, 522], [800, 522], [800, 610], [714, 610]]),
    z('kids-calling', 'Kids Calling', 'stage', arena, [[716, 612], [850, 612], [850, 655], [716, 655]]),
    z('deer-lodge-entrance', 'Deer Lodge & Great Plains Entrance', 'entrance', arena, [[800, 657], [890, 657], [890, 715], [800, 715]]),
    z('woodlands', 'Woodlands', 'stage', arena, [[345, 574], [495, 577], [495, 650], [375, 650]]),
    z('roots', 'Roots', 'stage', arena, [[497, 577], [625, 577], [642, 607], [700, 607], [700, 650], [497, 650]]),
    z('lost-eden', 'Lost Eden', 'arena', arena, [[390, 652], [798, 657], [798, 715], [730, 750], [640, 742], [400, 695]]),
    // Village and campsites
    z('village-green', 'Village Green', 'arena', north, [[838, 570], [935, 540], [1045, 822], [904, 878], [842, 700]]),
    z('great-holmes', 'Great Holmes (24 Hour Party People)', 'campsite', north, [[565, 658], [738, 558], [830, 592], [834, 710], [893, 885], [857, 985], [797, 1004], [682, 962], [607, 974], [540, 915], [645, 870], [610, 775], [545, 690]]),
    z('bracken-meadow', 'Bracken Meadow', 'campsite', north, [[466, 425], [658, 361], [735, 553], [565, 653], [388, 745], [440, 500]]),
    z('tangerine-fields', 'Tangerine Fields', 'campsite', north, [[382, 92], [515, 197], [624, 264], [656, 356], [503, 410], [458, 300]]),
    z('live-in-vehicles', 'Live-in Vehicles', 'campsite', north, [[520, 190], [540, 175], [640, 172], [770, 182], [888, 466], [738, 550], [662, 355], [628, 262]]),
    z('the-shire', 'The Shire', 'campsite', north, [[780, 182], [980, 205], [1090, 205], [1285, 344], [1165, 418], [1063, 440], [1068, 453], [925, 498], [895, 465]]),
    z('quiet-camping', 'Quiet Camping', 'campsite', north, [[927, 500], [1070, 455], [1097, 546], [963, 584]]),
    z('accessible-camping', 'Accessible Camping', 'campsite', north, [[966, 591], [1098, 550], [1150, 665], [1050, 820]]),
    z('haye-parks', 'Haye Parks', 'campsite', north, [[327, 173], [393, 173], [452, 310], [454, 400], [428, 497], [262, 505], [250, 498], [286, 310]]),
    z('saddleback-view', 'Saddleback View (Family Camping)', 'campsite', north, [[57, 537], [220, 542], [262, 509], [427, 501], [366, 740], [380, 900], [355, 950], [262, 962], [150, 770]]),
    z('emperors-fields', 'Emperors Fields North', 'campsite', east, [[825, 67], [933, 140], [893, 385], [758, 488], [660, 372], [558, 308], [572, 272], [590, 276]]),
    z('emperors-fields-south', 'Emperors Fields South', 'campsite', east, [[891, 390], [896, 560], [1008, 905], [1020, 960], [1000, 960], [935, 908], [797, 605], [762, 492]]),
    z('deer-lodge', 'Deer Lodge', 'campsite', south, [[402, 292], [715, 167], [760, 162], [943, 211], [968, 408], [856, 414], [912, 800], [875, 833], [690, 760], [655, 750], [540, 500], [432, 460]]),
    z('great-plains', 'Great Plains', 'campsite', south, [[948, 213], [985, 235], [1153, 455], [916, 796], [862, 419], [973, 413]]),
    // Gates and car parks
    z('green-gate', 'Green Gate & Box Office', 'entrance', plan, [[522, 337], [553, 337], [574, 395], [536, 390]]),
    z('silver-gate', 'Silver Gate', 'entrance', plan, [[606, 366], [636, 366], [636, 396], [606, 396]]),
    z('red-gate', 'Red Gate', 'entrance', plan, [[604, 858], [638, 858], [638, 892], [604, 892]]),
    z('west-car-park', 'General Car Park', 'parking', plan, [[482, 603], [499, 578], [552, 690], [572, 730], [566, 782]]),
    z('emperors-car-park', 'Emperors Field Car Park', 'parking', plan, [[782, 510], [789, 506], [789, 560], [822, 660], [813, 684], [781, 600]]),
    z('deer-lodge-car-park', 'Deer Lodge & Great Plains Car Park', 'parking', south, [[285, 352], [397, 296], [428, 462], [530, 510], [650, 760], [688, 810], [702, 866], [477, 866], [445, 725], [187, 540]]),
];

export const mapZones = () => ZONES.map(({ from, points, ...zone }) => ({
    ...zone,
    polygon: points.map((p) => { const m = toMap(from, p); return { x: Number(m.x.toFixed(4)), y: Number(m.y.toFixed(4)) }; }),
}));
