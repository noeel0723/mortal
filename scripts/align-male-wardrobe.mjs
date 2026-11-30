import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const canvas = 1254;
const sourceX = 627;
const targetX = 626;

// For each garment: source neckline Y, target Y, X/Y scale, and the start of
// the front collar. For open/hooded shapes, rise follows the collar fold outward.
const fittings = {
  basic_casual_tee: [913, 1016, .84, .89, 948],
  basic_denim_jacket: [905, 1010, .93, .91, 938],
  basic_hoodie: [898, 1032, .83, .81, 1035, .44],
  wardrobe_casual_tee: [822, 1026, .80, .84, 1034, .24],
  wardrobe_ferrari_jacket: [686, 954, .99, .79, 924],
  wardrobe_itadori_hoodie: [1002, 1033, .94, .89, 1029, .50],
  wardrobe_jester_hoodie: [960, 1036, .82, .78, 1035, .46],
  wardrobe_korean_tshirt: [925, 1000, .90, .90, 942],
  wardrobe_leather_jacket: [1027, 1034, .95, .98, 951],
  wardrobe_manchester_united: [971, 998, .94, .94, 948],
  wardrobe_spidey_hoodie: [872, 978, .92, .91, 937],
  wardrobe_spidey_shirt: [1022, 1028, .96, .99, 961],
  wardrobe_white_hoodie: [930, 1035, .91, .91, 1008],
  wardrobe_white_sweatshirt: [784, 974, .95, .86, 926],
};

// Measured on the adult male head: x=497..754 through y=850..960.
// Each landmark maps [new X, prior X, prior rim Y, new rim Y].
// The traced passes keep the prior fabric folds and separate the front rim
// from the rear tips in the same coordinate space: [X, first Y, last Y].
const necklineFits = {
  wardrobe_korean_tshirt: {
    necklineEnd: 1112,
    prior: [36, .18],
    landmarks: [[446, 446, 990, 990], [492, 513, 921, 917], [514, 531, 920, 916], [548, 559, 928, 922],
      [585, 591, 942, 932], [626, 626, 964, 951], [669, 663, 942, 932], [706, 695, 928, 922],
      [739, 723, 920, 916], [759, 738, 921, 917], [804, 804, 990, 990]],
    front: [[418, 991, 1080], [476, 953, 1095], [512, 915, 1102], [534, 922, 1102],
      [572, 933, 1102], [625, 941, 1102], [680, 933, 1102], [718, 921, 1102], [740, 914, 1102],
      [776, 953, 1095], [834, 991, 1080]],
  },
  wardrobe_ferrari_jacket: {
    necklineEnd: 1010,
    prior: [11, .16],
    landmarks: [[456, 456, 972, 972], [492, 518, 915, 911], [512, 533, 918, 908], [540, 555, 921, 916],
      [579, 586, 933, 924], [626, 626, 943, 934], [674, 667, 931, 923], [712, 697, 921, 915],
      [739, 721, 917, 907], [758, 734, 915, 910], [795, 795, 969, 969]],
    front: [[419, 986, 1086], [477, 949, 1096], [510, 913, 1102], [527, 917, 1102],
      [567, 925, 1102], [625, 939, 1102], [683, 925, 1102], [724, 917, 1102],
      [743, 913, 1102], [778, 949, 1096], [832, 986, 1086]],
  },
  wardrobe_leather_jacket: {
    necklineEnd: 1105,
    prior: [0, 0],
    landmarks: [[467, 467, 919, 919], [497, 497, 914, 912], [516, 516, 931, 928],
      [530, 530, 947, 941], [545, 545, 961, 954], [569, 569, 987, 978],
      [594, 594, 1008, 1004], [626, 626, 1034, 1034], [658, 658, 1008, 1004],
      [683, 683, 983, 978], [707, 707, 960, 954], [721, 721, 947, 941],
      [735, 735, 931, 928], [754, 754, 914, 912], [785, 785, 919, 919]],
    front: [[419, 993, 1102], [467, 938, 1102], [490, 914, 1102], [498, 913, 1102],
      [515, 929, 1102], [530, 944, 1102], [542, 952, 1102], [555, 963, 1102],
      [569, 979, 1102], [580, 995, 1102], [600, 1008, 1102], [626, 1028, 1102],
      [652, 1008, 1102], [672, 992, 1102], [683, 976, 1102], [697, 963, 1102],
      [710, 952, 1102], [721, 944, 1102], [736, 929, 1102], [753, 913, 1102],
      [762, 914, 1102], [785, 938, 1102], [833, 993, 1102]],
  },
  wardrobe_white_sweatshirt: {
    necklineEnd: 1080,
    prior: [19, .14],
    landmarks: [[442, 442, 1010, 1010], [491, 520, 925, 916], [512, 538, 927, 916], [541, 559, 933, 923],
      [582, 591, 944, 931], [626, 626, 955, 943], [672, 664, 944, 932], [713, 695, 933, 923],
      [741, 717, 928, 916], [761, 733, 925, 917], [807, 807, 1010, 1010]],
    front: [[415, 991, 1086], [479, 971, 1096], [510, 918, 1102], [530, 925, 1102],
      [569, 936, 1102], [625, 947, 1102], [684, 936, 1102], [721, 925, 1102],
      [742, 919, 1102], [779, 971, 1096], [837, 991, 1086]],
  },
};

function interpolateColumn(points, x) {
  const index = points.findIndex(([column]) => column >= x);
  if (index <= 0) return index === 0 && x === points[0][0] ? points[0].slice(1) : undefined;
  const [left, ...a] = points[index - 1];
  const [right, ...b] = points[index];
  const fraction = (x - left) / (right - left);
  return a.map((value, i) => value + (b[i] - value) * fraction);
}

function sampleNeckline(x, y, column, necklineEnd) {
  // Warp only around the neckline. Both ends of the sampling window are fixed.
  if (!column || y < 850 || y >= necklineEnd) return [x, y];
  const [sampleX, oldRim, newRim] = column;
  const taper = y < newRim ? (y - 850) / (newRim - 850) : (necklineEnd - y) / (necklineEnd - newRim);
  const horizontal = taper * taper * (3 - 2 * taper);
  return [x + (sampleX - x) * horizontal, y + (oldRim - newRim) * taper];
}

const unit = (value) => Math.min(1, Math.max(0, value));

function samplePriorFit(x, y, [lift, close]) {
  const offset = x - targetX;
  const weight = unit((y - 855) / 72) * unit((1100 - y) / 124) * unit((218 - Math.abs(offset)) / 111);
  return [x + offset * close * weight, y + lift * weight];
}

function garmentMask(source) {
  const keep = new Uint8Array(canvas * canvas);
  const pending = new Int32Array(keep.length);
  let seed = keep.length - canvas + sourceX;
  while (seed >= 0 && source[seed * 4 + 3] < 128) seed -= canvas;
  if (seed < 0) throw Error('No opaque fabric found along the center of the torso');
  keep[seed] = 1;
  pending[0] = seed;
  let end = 1;
  for (let start = 0; start < end; start++) {
    const index = pending[start];
    const x = index % canvas;
    const y = Math.floor(index / canvas);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(canvas - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(canvas - 1, x + 1); nx++) {
        const next = ny * canvas + nx;
        if (keep[next] || source[next * 4 + 3] < 18) continue;
        keep[next] = 1;
        pending[end++] = next;
      }
    }
  }
  return keep;
}

function nearFabric(keep, sx, sy) {
  for (let y = Math.max(0, sy - 2); y <= Math.min(canvas - 1, sy + 2); y++) {
    for (let x = Math.max(0, sx - 2); x <= Math.min(canvas - 1, sx + 2); x++) {
      if (keep[y * canvas + x]) return true;
    }
  }
  return false;
}

function encodeCrop(full, [left, top, width, height]) {
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y + top) * canvas + left) * 4;
    pixels.set(full.subarray(start, start + width * 4), y * width * 4);
  }
  return encodeRgba(width, height, pixels, true);
}

const frames = {};
mkdirSync(output, { recursive: true });
for (const [name, [sourceY, targetY, scaleX, scaleY, collarY, rise = 0]] of Object.entries(fittings)) {
  const source = readRgba(new URL(`outfits/outfit_male_${name}.png`, root), canvas);
  const keep = garmentMask(source);
  const body = new Uint8Array(source.length);
  const collar = new Uint8Array(source.length);
  const neck = necklineFits[name];
  const columns = neck && Array.from({ length: canvas }, (_, x) => interpolateColumn(neck.landmarks, x));
  const front = neck && Array.from({ length: canvas }, (_, x) => interpolateColumn(neck.front, x));
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) {
    for (let x = 0; x < canvas; x++) {
      const [priorX, priorY] = columns ? sampleNeckline(x, y, columns[x], neck.necklineEnd) : [x, y];
      const [sampleX, sampleY] = neck ? samplePriorFit(priorX, priorY, neck.prior) : [x, y];
      const sx = Math.floor(sourceX + (sampleX - targetX + .5) / scaleX);
      const sy = Math.floor(sourceY + (sampleY + .5 - targetY) / scaleY);
      if (sx < 0 || sx >= canvas || sy < 0 || sy >= canvas) continue;
      const index = (sy * canvas + sx) * 4;
      if (source[index + 3] <= 1 || !nearFabric(keep, sx, sy)) continue;
      const distance = Math.abs(x - targetX);
      const range = front?.[Math.round(priorX)];
      const atCollar = front ? range && priorY >= range[0] && priorY < range[1] :
        distance <= 210 && y >= collarY - rise * Math.min(150, distance) && y < 1102;
      const layer = atCollar ? collar : body;
      layer.set(source.subarray(index, index + 4), (y * canvas + x) * 4);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (bottom !== canvas - 1) throw Error(`${name} does not reach the portrait hem`);
  // Both passes share the crop and alpha is copied to exactly one pass.
  const frame = [left, top, right - left + 1, bottom - top + 1];
  writeFileSync(new URL(`outfit_male_${name}.png`, output), encodeCrop(body, frame));
  writeFileSync(new URL(`collar_male_${name}.png`, output), encodeCrop(collar, frame));
  frames[name] = frame;
}

writeFileSync(new URL('../src/portraits/maleWardrobeFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-male-wardrobe.mjs. Values are x, y, width, height.\n' +
  'export const maleWardrobeFrames = {\n' + Object.entries(frames)
    .map(([name, frame]) => `  ${name}: [${frame.join(', ')}],\n`).join('') + '} as const;\n');
console.log(frames);
