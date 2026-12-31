// What goes where: the clutter, wildlife and breakable things in each place. The parts themselves are in scenery.js.
// Keep solid things near the edges (z beyond 5 either way), and clear of doors, drains and wherever a chapter puts people.
import { Dressing } from './scenery.js';
import { seeded, clamp } from './util.js';

const STRAW = ['#b79a4c', '#a98e46', '#c9b06a'], LEAVES = ['#8a4a1c', '#a5672b', '#6b3a1a', '#94802f'], PAPER = ['#8a7f62', '#75694f'], SHARDS = ['#9a5232', '#cfc3a4', '#5a6a7a'], GREY = ['#6a6864', '#55524d', '#7d7a74'];
const GRASS = ['#5f7142', '#6f7a44', '#80784a', '#4f6236', '#8a8450'], WEEDS = ['#4c5a34', '#5d6638', '#6b6a42'];
// Weeds grow where nobody walks: along the walls.
const edges = (x, z) => clamp((Math.abs(z) - 5.6) / 3, 0.03, 1);

export function dressSquare(level, gore, put) {
  const R = seeded(301), d = new Dressing(level, gore, R, put);
  d.patches.glow = 2.3; d.floor(0, -1, 7.4, ['#5d5a52', '#7a7466', '#4a4a50'], 0.5);
  d.row(-19, 19, 12.4, ['rubble', 'sacks', 'basket', 'bucket', 'shroud', 'wheel', 'coffins', 'fallen'], 2.6, [-17.6, 16.9, 17.6]);
  d.row(-13, 13, -12.7, ['bench', 'planter', 'sacks', 'tub', 'basket', 'ladder', 'logs'], 2.4, [-6, -5, 0.3, 5.8, 6.7, -9.5, 9.5, -14]);
  d.prop('stocks', -11.4, -11.9, 0.3); d.prop('notices', 11.9, -12.2, -0.2); d.prop('handcart', -18.2, -3.4, 1.4); d.prop('fish', 18, -1.9, -1.4); d.prop('coffins', 18.3, 4.6, 1.5); d.prop('laundry', -18.4, 3.9, 1.35); d.prop('shroud', 9.8, 7.4, 0.4); d.prop('tent', -18.2, 8.4, 1.3);
  for (const [x, z, a, b, c] of [[-5.3, -8.9, 2.6, 1.6, '#857a52'], [5.3, -8.8, 2.4, 1.5, '#6d6a4c'], [8.4, 6.2, 2.8, 2, '#6b5a4a'], [-7.2, 5.4, 2.4, 1.9, '#5c6650'], [0, -1, 4.2, 3.7, '#5a6455'], [-14, -10, 3, 2, '#6a5640'], [13, 10, 3.4, 1.8, '#7a6d4a'], [-13.5, 9.6, 3.2, 1.8, '#5f6b45'], [15, -3, 2, 3.2, '#6a5f4c']]) d.patch(x, z, a, b, c, 0.75);
  d.trail(-16, 16, (x) => 3.2 + Math.sin(x * 0.25) * 0.5, 0.35, '#5a5142', 0.55); d.trail(-16, 16, (x) => 4.6 + Math.sin(x * 0.25) * 0.5, 0.35, '#5a5142', 0.55);
  d.heap(5.3, -8.6, 1.8, 40, STRAW, 0.05, 6); d.heap(8.4, 6.6, 2, 45, STRAW, 0.05, 6); d.litter(90, [-16, 16, -11, 11], [...LEAVES, ...PAPER], 0.13, 1.3); d.litter(120, [-17, 17, -11.5, 11.5], STRAW, 0.035, 7); d.pebbles(110, [-17, 17, -11.5, 11.5], GREY, 0.07);
  d.grass(520, [-19, 19, -12.8, 12.8], (x, z) => Math.max(clamp((Math.abs(z) - 9.5) / 3, 0, 1), clamp((Math.abs(x) - 14) / 3, 0, 1), Math.hypot(x, z + 1) < 3.1 && Math.hypot(x, z + 1) > 2.6 ? 1 : 0.03), WEEDS);
  d.breaks([['pot', -7.5, -10.8], ['pot', 7.7, -10.8], ['pumpkin', -2.7, -10.9], ['pumpkin', 2.7, -10.9], ['crate', -15.4, 9], ['crate', -14.2, 10], ['barrel', 14.6, 9.6], ['barrel', 15.5, 8.6], ['pumpkin', 8.6, 10.6], ['pumpkin', 9.5, 10.2], ['pot', -8.5, 10.4], ['pot', -7.6, 10.8], ['crate', 6.1, 10.6], ['pot', -15.7, -6.7], ['pot', 15.6, -6.4], ['crate', 15.6, -5.2], ['barrel', -15.6, 6.3]]);
  for (const [x, z] of [[0, -10.4], [-15.7, -3.6], [15.6, 6.2], [0.3, 10.5]]) d.lamp(x, z);
  d.crows([[-13.3, 4.42, -12.8], [-12.7, 4.42, -12.9], [9, 0.02, 7.6], [10.4, 0.02, 8.2], [-3.4, 0.02, 2.6], [4.8, 0.02, -4.4], [-11, 0.02, -8.2]]); return d.done(['ash', 'leaf']);
}

export function dressOutskirts(level, gore, put, { road, RIVER, BARN }) {
  const R = seeded(302), d = new Dressing(level, gore, R, put), farm = ['sacks', 'basket', 'bucket', 'logs', 'stump', 'trough', 'coop', 'cabbages', 'sunflowers', 'planter', 'handcart', 'dung', 'laundry', 'tub', 'bench', 'wheel'], low = ['cabbages', 'logs', 'stump', 'sacks', 'rubble', 'bucket', 'wheel', 'sunflowers', 'basket'];
  d.row(-16, 6, -8.4, farm, 2.6, [-9, 6.5]); d.row(8, 56, -8.4, farm, 2.7, [22, 30, 51, 55]); d.row(67, 94, -8.4, farm, 2.7, [75]); d.row(108, 132, -8.4, farm, 2.6, [128]);
  d.row(-16, 57, 8.6, low, 3.4); d.row(67, 133, 8.6, low, 3.4); d.row(135, 169, 8.4, ['bones', 'rubble', 'coffins', 'shroud', 'bones', 'fallen'], 3.2, [151.5]);
  d.prop('nets', 57.4, -8.5, 0.1); d.prop('boat', 68.2, 8.2, 0.5); d.prop('fish', 68.4, -8.3, -0.1); d.prop('boat', 57, 8.4, -0.4); d.prop('grave', 151.5, 7.9, 0); d.prop('grave', 168.5, -6.6, 0.1); d.prop('coffins', 162.4, -8.6, 0.1); d.prop('tent', -13, 7.4, 0.2); d.prop('candles', 149.4, -8.9); d.prop('candles', 153.2, -8.9);
  for (const [x, z, r] of [[70.5, 5.6, 0.6], [110.5, 4.4, 2], [125.4, -4.4, 0.3], [136, 2.6, 1]]) { d.prop('fallen', x, z, r); d.prop('arrows', x + 1.1, z - 0.6, r); } d.prop('shroud', 106.4, 6.4, 0.4); d.prop('wheel', 43.6, 5.4, 0.9);
  for (const s of [-0.75, 0.75]) for (const [a, b] of [[-17, 59.5], [65, 166]]) d.trail(a, b, (x) => road(x) + s, 0.3, '#4f4636', 0.85);
  for (let x = -14; x < 168; x += 6.5) { if (x > 57 && x < 68) continue; d.patch(x + R() * 4, (R() - 0.5) * 11, 1.6 + R() * 2, 0.9 + R() * 1.1, ['#6b5f4a', '#7a7a48', '#5a6a3c', '#8a7d55'][(R() * 4) | 0], 0.7); }
  d.patch(BARN.x, -5.6, 6, 2.6, '#4a4034', 0.85); d.patch(25, -4.6, 1.6, 1.2, '#6b5f4a'); d.heap(BARN.x + 2, -5.8, 4, 90, STRAW, 0.045, 7); d.heap(34.8, 5.6, 2.2, 60, STRAW, 0.045, 7); d.heap(11, -5, 1.8, 40, STRAW, 0.045, 7); d.heap(158, -6, 2.4, 50, STRAW, 0.045, 7);
  const dryland = (x) => x < RIVER.x0 - 0.8 || x > RIVER.x1 + 0.8, wild = (x, z) => { if (!dryland(x) || (x > 12 && x < 32 && z < -3 && z > -7.4)) return 0; const off = Math.abs(z - road(x)), yard = Math.hypot(x - BARN.x, (z + 5) * 1.6) < 7 ? 0.15 : 1; return clamp((off - 1.7) / 3.4, 0, 1) * yard * (0.35 + 0.65 * clamp(Math.sin(x * 0.55) * Math.sin(z * 0.8 + x * 0.2) + 0.5, 0, 1)); };
  d.grass(7600, [-18, 168, -9.6, 9.3], wild, GRASS); d.grass(900, [-18, 134, -9.4, 9.2], (x, z) => wild(x, z) * 0.8, ['#c9a93a', '#b8604a', '#a8a0c0', '#c4bfa8'], 1);
  d.litter(420, [-17, 167, -8.8, 8.8], LEAVES, 0.12, 1.3); d.pebbles(520, [-17, 59, -8, 8.6], GREY, 0.075); d.pebbles(700, [66, 167, -8, 8.6], GREY, 0.075);
  d.breaks([['pumpkin', 13.2, 5.9], ['pumpkin', 14.2, 6.5], ['pumpkin', 15.1, 5.7], ['pumpkin', 28.6, -6.6], ['pumpkin', 38.4, -6.5], ['pumpkin', 39.4, -6.9], ['pumpkin', 49.6, 6.3], ['pumpkin', 76, -6.7], ['pumpkin', 77, -6.2], ['pumpkin', 84.2, 6.3], ['pumpkin', 113.4, 6.3], ['pumpkin', 114.5, 6.8],
    ['crate', 46.4, -6.7], ['crate', 92, 6.4], ['crate', 93.1, 6.8], ['crate', 109.6, -6.7], ['crate', 130.4, 6.2], ['barrel', 2.6, 6.6], ['barrel', 31.2, -6.6], ['barrel', 86.4, -6.7], ['barrel', 121, -6.6], ['barrel', 131.6, 6.7], ['bale', 24, 6.4], ['bale', 69.6, -6.3], ['bale', 90.6, -6.4], ['bale', 118.4, 6.5], ['pot', 134.6, 5.6], ['pot', 148.6, 6.9], ['pot', 166, -5.4]]);
  for (const [x, z] of [[43.4, -6.8], [74, 6.4], [126.4, -6.3]]) d.hive(x, z);
  d.crows([[25.1, 1.65, -4.6], [18, 0.02, -4.9], [28.4, 0.02, -3.6], [42.6, 0.02, 5.9], [56, 0.02, 2.8], [71.6, 0.02, 4.8], [111, 0.02, 3.6], [138, 0.02, -3.4], [141.6, 0.02, 4], [145, 0.02, -2.6], [160.4, 0.02, 3.8], [162.2, 0.02, -3.2], [152.6, 0.02, 6.6]]);
  for (let i = 0; i < 9; i++) d.mists.push([134 + i * 4.2, -7 + (i * 5 % 14), 3.4]); for (let i = 0; i < 4; i++) d.mists.push([62.2, -9 + i * 6, 2.6]); return d.done(['leaf', 'fly']);
}

export function dressCity(level, gore, put, { GRATES, PLAZA }) {
  const R = seeded(303), d = new Dressing(level, gore, R, put), town = ['planter', 'laundry', 'fish', 'tub', 'sacks', 'basket', 'bench', 'coffins', 'shroud', 'handcart', 'ladder', 'bucket', 'logs', 'notices', 'wheel'], low = ['shroud', 'rubble', 'sacks', 'basket', 'coffins', 'bones', 'fallen', 'bucket', 'wheel', 'planter'];
  d.patches.glow = 2.3; d.floor(157, 0.4, 7.2, ['#5d5a52', '#7a7466', '#5a3434'], 0.5);
  d.row(-10, 121, -8.6, town, 2.5, [-8, 3, 9.7, 12.8, 14, 15.2, 19.4, 26.6, 28, 29.8, 31, 32.2, 43.6, 53.2, 62.4, 71, 88, 105.4, 114.4]); d.row(129, 142, -8.5, town, 2.5, [141]); d.row(-10, 121, 8.6, low, 3); d.row(129, 172, 8.6, low, 3); d.prop('stocks', 138.6, -7.2, 0.2, 0.9); d.prop('notices', 6.4, -7.9, 0.1);
  d.trail(-16, 122, (x) => 0.2 + Math.sin(x * 0.11) * 0.25, 0.55, '#4a4a3a', 0.9); d.trail(128, 172, () => 0.2, 0.55, '#4a4a3a', 0.7); for (const z of [-7.6, 7.8]) d.trail(-16, 172, (x) => z + Math.sin(x * 0.4) * 0.3, 0.9, '#5a6240', 0.7);
  for (let x = -12; x < 172; x += 7) d.patch(x + R() * 5, (R() - 0.5) * 12, 1.4 + R() * 1.8, 0.8 + R(), ['#6b5f4a', '#5f6748', '#857a52', '#54493c'][(R() * 4) | 0], 0.7); for (const g of [...GRATES, ...PLAZA]) d.patch(g.x, g.z, 2.5, 2, '#3f3a2c', 0.9);
  for (const x of [45.5, 58, 68.5, 80]) d.heap(x, -5, 1.8, 40, STRAW, 0.04, 7); d.litter(300, [-14, 172, -8, 8.6], [...PAPER, ...LEAVES], 0.13, 1.3); d.litter(260, [-14, 172, -8.4, 8.6], STRAW, 0.035, 7); d.litter(130, [40, 122, -7.6, 8], SHARDS, 0.08, 1.2); d.pebbles(420, [-14, 172, -8.6, 8.8], GREY, 0.07); d.grass(1500, [-15, 174, -9.4, 9.2], edges, WEEDS);
  d.breaks([['pot', 2, 6.2], ['pot', 3, 6.7], ['crate', 6.4, 6.6], ['barrel', 11, -6.6], ['pumpkin', 24.4, 6.4], ['crate', 28.6, 6.2], ['crate', 29.7, 6.7], ['pot', 38.6, -6.7], ['pot', 39.6, -7], ['barrel', 42, 6.5], ['pumpkin', 48.6, -6.6], ['pumpkin', 55, -6.7], ['pot', 61.3, -6.6], ['crate', 65, -6.6], ['pumpkin', 72, -6.7], ['barrel', 77, 6.3], ['crate', 92, -6.6], ['crate', 93.2, -6.9], ['pot', 100, 6.2], ['pot', 101, 6.7], ['barrel', 104, 6.4], ['pumpkin', 113, -6.6], ['pumpkin', 114, -6.9], ['crate', 118.4, 6.4], ['barrel', 131, 6.3], ['pot', 135.6, -6.5], ['pot', 141, -6.7], ['crate', 152.6, 6.8], ['barrel', 160, 6.9], ['pot', 171, 5.2]]);
  for (const [x, z] of [[-1, 6.8], [20.4, 6.5], [38, 5.6], [63, 6.9], [96.4, 6.5], [109.6, -6.5], [138, 6.2], [172, -2.6]]) d.lamp(x, z);
  d.crows([[7.4, 0.02, 4], [23, 0.02, -3.6], [40.4, 0.02, 4.6], [48, 0.02, 3.4], [66.6, 0.02, -4.2], [84.6, 0.02, 4], [98, 0.02, -4.6], [131.6, 0.02, 3.2], [146.6, 0.02, -5.4], [162, 0.02, 2.8]]); return d.done(['ash', 'leaf']);
}

export function dressCastle(level, gore, put) {
  const R = seeded(304), d = new Dressing(level, gore, R, put);
  d.patches.glow = 2.3; d.floor(57, 0, 6.8, ['#4a4a54', '#6b6670', '#3f3a48'], 0.6); d.floor(144, 4.7, 2.6, ['#6b6670', '#5a2a30'], 0.6); d.floor(167.5, 4.7, 2.6, ['#6b6670', '#5a2a30'], 0.6);
  // Outside, where people gave up and ran.
  d.row(-15, 18, -8.7, ['sacks', 'chest', 'fallen', 'bones', 'wheel', 'shields', 'handcart', 'coffins', 'tent'], 2.7, [-9, -8, 1.5, 3.8, 5.5, 7.2, 9.5, 10.5]); d.row(-15, 18, 8.6, ['rubble', 'bones', 'sacks', 'fallen', 'shroud', 'arrows'], 3);
  d.prop('chest', 2.2, -7.9, 0.2); for (const [x, z, r] of [[-1, 5.2, 0.5], [12, 3.8, 1.8], [15, -3, 2.6]]) { d.prop('fallen', x, z, r); d.prop('arrows', x + 1, z - 0.4, r); }
  // The yard, where the guards used to train.
  d.row(37, 71, -8.8, ['rack', 'shields', 'logs', 'bench', 'weights', 'sacks', 'bucket', 'ladder'], 2.4, [39.5, 51, 52, 53, 62.4, 64.5, 58.4, 60.4]); d.prop('forge', 58.4, -8.7); d.prop('anvil', 60.4, -8.3, 0.4); d.row(37, 79, 8.5, ['rubble', 'logs', 'bones', 'shields', 'sacks', 'fallen', 'weights'], 3, [42.5, 50.5, 64, 78]);
  d.row(83, 123, 8.5, ['bones', 'rubble', 'books', 'chest', 'bones', 'fallen'], 3, [89.5, 90.8, 121]); for (const [x, z] of [[92.5, -8.6], [100.4, -8.7], [109, -8.6], [117, -8.7]]) d.prop(x % 2 > 1 ? 'chest' : 'books', x, z);
  d.row(127, 163, 8.5, ['column', 'rubble', 'bones', 'chest', 'books'], 3.2); d.row(127, 145, -8.7, ['candles', 'chest', 'column', 'books'], 2.8, [128, 146]); d.prop('candles', 147.6, -5.9); d.prop('candles', 154.6, -5.9); d.prop('chest', 155.2, -7.6, -0.3); d.prop('books', 163.6, -8.4); d.prop('column', 173, -8.3, 0.2);
  for (let x = -12; x < 18; x += 6) d.patch(x + R() * 4, (R() - 0.5) * 11, 1.8 + R() * 1.6, 1 + R(), ['#6b5f4a', '#5f6748', '#54493c'][(R() * 3) | 0], 0.75); for (let x = 38; x < 80; x += 6) d.patch(x + R() * 4, (R() - 0.5) * 11, 1.8 + R() * 1.6, 1 + R(), ['#7d7050', '#857a52', '#5f6748'][(R() * 3) | 0], 0.75);
  for (const s of [-0.8, 0.8]) d.trail(-16, 19, (x) => s + Math.sin(x * 0.2) * 0.3, 0.3, '#4f4636', 0.8); d.trail(32, 79, (x) => Math.sin(x * 0.14) * 1.2, 1.3, '#5c5440', 0.7);
  for (const [x, z] of [[55, -6], [57, 2.6], [46, -2.4], [68, -2.2], [43, 6.4], [64, 6.6]]) d.heap(x, z, 2, 50, STRAW, 0.045, 7); d.heap(98, -0.6, 2.8, 40, SHARDS, 0.08, 1.3); d.heap(106.4, 4, 2.8, 40, SHARDS, 0.08, 1.3); d.heap(114.4, -0.4, 2.8, 40, SHARDS, 0.08, 1.3); d.heap(168, -7.6, 3, 45, PAPER, 0.24, 1.35);
  d.litter(160, [-15, 18.6, -8.4, 8.8], [...LEAVES, ...PAPER], 0.13, 1.3); d.litter(170, [32, 79, -8.6, 8.8], STRAW, 0.035, 7); d.litter(130, [83, 176, -8.4, 8.8], ['#7a0d14', '#cfc09a', '#5a4a2c'], 0.1, 1.4); d.pebbles(150, [-15, 18.6, -8.4, 8.8], GREY, 0.08); d.pebbles(320, [32, 176, -8.6, 8.8], GREY, 0.075); d.grass(380, [-15, 18.4, -9.2, 9.2], edges, WEEDS); d.grass(420, [33, 79, -9.2, 9.2], edges, WEEDS);
  d.breaks([['crate', -2, -6.4], ['barrel', 3, 6.6], ['pot', 11, 6.6], ['dummy', 48.6, -6.6], ['dummy', 55, -6.5], ['dummy', 58.4, -6.6], ['dummy', 48.2, 6.6], ['barrel', 60.6, 6.7], ['crate', 67, 6.2], ['crate', 70.6, 6.6], ['pot', 71.4, -6.5], ['pot', 77.6, -6.4],
    ['chair', 97, -3.4], ['chair', 99, -3.4], ['chair', 106, 4.2], ['chair', 107.8, 4.2], ['chair', 113.6, -3.3], ['chair', 115.5, -3.3], ['urn', 88.4, -6.8], ['urn', 98, -6.9], ['urn', 114, -6.9], ['urn', 100.4, 6.7], ['urn', 117, 6.6], ['pot', 123, -6.6],
    ['urn', 129, 6.3], ['urn', 136, 6.8], ['urn', 146, 6.9], ['urn', 146.4, -6.2], ['urn', 155.8, -5.6], ['urn', 162.6, 6.9], ['urn', 171.4, 5.6], ['chair', 131, 5.4], ['chair', 153.4, 6.7]]);
  for (const a of [[91.4, 0.2, 91.4, -7.1], [109.4, -0.6, 108.6, -7.1], [132.6, 0, 132, -7], [163.2, 0.6, 162.4, -7]]) d.chandelier(...a);
  d.crows([[-0.4, 0.02, 4.4], [13.2, 0.02, 3], [-9, 2.95, -8.6], [9.5, 2.95, -8.6], [50, 0.02, 3], [61, 0.02, -3], [66, 0.02, 5]]); for (let i = 0; i < 6; i++) d.mists.push([25 + (i % 2) * 3, -10 + i * 3.6, 2.8]); return d.done(['dust']);
}

export function dressTower(level, gore, put) {
  const R = seeded(305), d = new Dressing(level, gore, R, (x, z, a, fn) => put(x, 0, z, a, fn)), war = ['rack', 'shields', 'weights', 'coil', 'sacks', 'ladder', 'arrows', 'tent', 'fallen', 'bench'], low = ['rubble', 'arrows', 'weights', 'bones', 'coil', 'shields', 'fallen'];
  d.patches.glow = 2.1; d.floor(120, 0, 7.6, ['#5a4a4a', '#75686a', '#4a2f52'], 0.6); d.floor(76, 0, 5.4, ['#5a4a4a', '#75686a'], 0.5);
  d.row(-15, 92, -8.5, war, 3, [-10, 4, 8, 33.5, 46, 48.6, 50, 58, 62, 66, 67, 90]); d.row(-15, 92, 8.5, low, 3.2, [21, 48, 88]); d.row(96, 136, 8.5, ['bones', 'rubble', 'column', 'chest', 'bones'], 3); d.row(96, 114, -8.4, ['bones', 'chest', 'column'], 3, [98.5, 103, 109, 113]); d.prop('telescope', 48.6, -8.2); d.prop('candles', 116.4, -6.9); d.prop('candles', 123.6, -6.9);
  for (const [x, z, r] of [[-1, 5, 0.5], [9, -4.6, 1.8], [21, -4.8, 2.6], [34, 5, 0.2], [52, -4.6, 1.2], [69, -5, 2.2], [82, 5, 0.6], [101, 4.8, 1.4], [115, 5.6, 2.8], [131, -4.4, 0.4]]) { d.prop('fallen', x, z, r); d.prop('arrows', x + 1.1, z - 0.4, r); d.patch(x, z, 1.8, 1.3, '#4a4036', 0.8); }
  for (let x = -12; x < 138; x += 7) d.patch(x + R() * 5, (R() - 0.5) * 13, 1.4 + R() * 1.8, 0.8 + R(), ['#4f4840', '#5a5a40', '#6b5f4a', '#3d3834'][(R() * 4) | 0], 0.75); for (const z of [-8, 8]) d.trail(-16, 138, (x) => z + Math.sin(x * 0.4) * 0.3, 0.9, '#55593c', 0.7);
  d.litter(280, [-15, 137, -8.6, 8.8], ['#3a3430', '#1c1a1a', '#8f8a88', '#cfc09a'], 0.11, 1.3); d.pebbles(560, [-15, 137, -8.8, 9], GREY, 0.08); d.grass(620, [-15, 137, -9.2, 9.2], edges, WEEDS); d.heap(120, -6, 4.5, 70, ['#f2b51d', '#d9931a', '#cbbd94'], 0.09, 1.2);
  d.breaks([['crate', -8, 6.4], ['barrel', 1, -6.6], ['crate', 17.4, 6.4], ['crate', 18.5, 6.8], ['pot', 31, -6.6], ['barrel', 36.6, 6.6], ['pot', 45, 6.5], ['crate', 47, -6.6], ['barrel', 61, 6.6], ['pot', 64, -6.5], ['pot', 72, 6.7], ['crate', 80, -6.7], ['crate', 90.6, 6.4], ['urn', 101.4, 6.7], ['urn', 107.4, -6.6], ['urn', 112, 6.8], ['urn', 126, 6.8], ['urn', 130.6, 6.4], ['urn', 126.4, -6.6]]);
  for (const [x, z] of [[4.6, 5.6], [21, -5.8], [55.4, 5.6], [99.6, -5.4], [122, 6.2]]) d.ballista(x, z);
  d.crows([[-0.2, 0.02, 4.2], [22, 0.02, -4], [35, 0.02, 4], [51, 0.02, -3.8], [81, 0.02, 4.2], [102.2, 0.02, 4.2], [70, 1.6, -9.6], [27.6, 1.6, -9.6], [116.2, 0.02, 4.8]]); return d.done(['ember', 'ash']);
}
