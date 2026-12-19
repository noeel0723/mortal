import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { ageShadowRgb, avatarHairRamps, avatarIrisRamps, avatarSkinMidtones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { malePackFrames } from '../src/portraits/malePackFrames.ts';
import { maleFacialFrames } from '../src/portraits/maleFacialFrames.ts';
import { femaleAvatarFrames, femaleEyeCenters } from '../src/portraits/femaleAvatarFrames.ts';
import { femaleCatalogFrames } from '../src/portraits/femaleCatalogFrames.ts';
import { teenFacialFrames } from '../src/portraits/teenFacialFrames.ts';
import { childFacialFrames } from '../src/portraits/childFacialFrames.ts';
import { infantFacialFrames } from '../src/portraits/infantFacialFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { maleSourceIris } from './lib/male-eye-layout.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const onlyHairColor = process.argv.find((arg) => arg.startsWith('--hair='))?.slice('--hair='.length);
if (onlyHairColor !== undefined && !Object.hasOwn(avatarHairRamps, onlyHairColor)) throw Error(`Unknown hair color: ${onlyHairColor}`);
const rgb = (color) => [color >> 16, color >> 8 & 255, color & 255];
const luma = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
const clamp = (value, max = 255) => Math.max(0, Math.min(max, value));

function rampTable(colors, stops) {
  const ramp = colors.map(rgb);
  return Array.from({ length: 256 }, (_, value) => {
    const high = stops.findIndex((stop) => value < stop);
    if (high < 0) return ramp.at(-1);
    if (high === 0) return ramp[0];
    const weight = (value - stops[high - 1]) / (stops[high] - stops[high - 1]);
    return ramp[high - 1].map((channel, index) => Math.round(channel * (1 - weight) + ramp[high][index] * weight));
  });
}

// Coordinates are local to the approved cropped PNG. Chroma keeps the pupil,
// pale reflections, whites and outline untouched within the iris bounds.
function almondIris(x, y, r, g, b) {
  if (y < 26 || y > 80 || r < 65 || r - g < 12 || g - b < 10 || r - b < 38) return false;
  if (y <= 69) return (x >= 76 && x <= 138) || (x >= 287 && x <= 349);
  if (y <= 78) return (x >= 84 && x <= 135) || (x >= 291 && x <= 347);
  return (x >= 89 && x <= 130) || (x >= 300 && x <= 340);
}

function sharpIris(x, y, r, g, b) {
  const [left, top] = malePackFrames.eyes_male_sharp_amber;
  const cx = left + x;
  const cy = top + y;
  const leftIris = cx >= 502 && cx <= 559 && cy >= 607 && cy <= 646;
  const rightIris = cx >= 705 && cx <= 763 && cy >= 605 && cy <= 644;
  return (leftIris || rightIris) && r >= 88 && r - g >= 18 && g - b >= 14 && r - b >= 44 &&
    !(r >= 248 && g >= 216); // Keep the supplied catchlights and the dark pupil.
}

function preparedEyeMask(shape) {
  const [left, top] = maleFacialFrames[`eyes_male_${shape}_amber`];
  return (x, y, r, g, b) => maleSourceIris(shape, left + x, top + y, r, g, b);
}

// The pale amber band at the bottom is part of the iris ramp. The neutral
// reflections, sclera, lid tint, lashes, and black pupil keep their source RGB.
const femaleIrisPigments = new Set([0x3e200f, 0x965120, 0xa3632c, 0x75401d, 0xc17c33, 0xe0a24d, 0xf8d68d, 0xedb967, 0xfbe1a0]);

function femaleAlmondIris(x, y, r, g, b) {
  const [left, top] = femaleAvatarFrames.eyes_female_almond_amber;
  const canvasX = left + x, canvasY = top + y;
  const [leftPupil] = femaleEyeCenters.leftEye;
  const [rightPupil] = femaleEyeCenters.rightEye;
  return canvasY >= 584 && canvasY <= 673 &&
    ((canvasX >= leftPupil - 52 && canvasX <= leftPupil + 43) || (canvasX >= rightPupil - 42 && canvasX <= rightPupil + 53)) &&
    femaleIrisPigments.has(r << 16 | g << 8 | b);
}

function femalePackIris(shape, regions) {
  const [left, top] = femaleCatalogFrames[`eyes_female_${shape}_amber`].frame;
  return (x, y, r, g, b) => femaleIrisPigments.has(r << 16 | g << 8 | b) &&
    regions.some(([x1, y1, x2, y2]) => left + x >= x1 && left + x <= x2 && top + y >= y1 && top + y <= y2);
}

// The teen art contains many near-identical RGBs. Fit each mask to its
// measured iris window and reject dark pupil, lid, and near-neutral pixels.
function fittedIrisMask(regions, x, y, r, g, b) {
  return r >= 76 && r - g >= 15 && g - b >= 12 && r - b >= 41 &&
    regions.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom);
}

const fittedIrisMasks = Object.fromEntries([teenFacialFrames, childFacialFrames, infantFacialFrames].flatMap(Object.values).flatMap((frames) =>
  Object.entries(frames).flatMap(([id, data]) => 'iris' in data ?
    [[id, (x, y, r, g, b) => fittedIrisMask(data.iris, x, y, r, g, b)]] : [])));

const irisMasks = {
  ...fittedIrisMasks,
  'male-almond-amber-eyes': almondIris,
  'male-sharp-amber-eyes': sharpIris,
  eyes_male_round_amber: preparedEyeMask('round'),
  eyes_male_soft_amber: preparedEyeMask('soft'),
  eyes_female_almond_amber: femaleAlmondIris,
  eyes_female_sharp_amber: femalePackIris('sharp', [[466, 586, 554, 648], [700, 586, 788, 648]]),
  eyes_female_round_amber: femalePackIris('round', [[466, 574, 554, 654], [700, 574, 788, 654]]),
  eyes_female_soft_amber: femalePackIris('soft', [[466, 582, 554, 650], [700, 582, 788, 650]]),
};

const longHairAccents = new Set([0x925659, 0xb97769, 0xd4937c, 0xe8ae92, 0xf5c5a7, 0xfbd9bc]);
const secondaryHair = { Black: 'Black', Ink: 'Ash', Chestnut: 'Honey', Honey: 'Chestnut', Ash: 'Ink', Plum: 'Ash' };

function recolor(id, slot, width, source, palette, variant) {
  const pixels = new Uint8Array(source);
  if (slot === 'aging') {
    const color = ageShadowRgb(variant);
    for (let index = 0; index < pixels.length; index += 4) {
      if (source[index + 3]) pixels.set(color, index);
    }
    return pixels;
  }
  const { family, original } = palette;
  const iris = irisMasks[id];
  if (family === 'eye' && !iris) throw Error(`Add an iris mask for ${id} before generating variants.`);
  const ramp = family === 'hair' ? rampTable(avatarHairRamps[variant], [0, 28, 85, 145, 225]) :
    family === 'eye' ? rampTable(avatarIrisRamps[variant], [34, 73, 119, 178, 236]) : undefined;
  const accent = id.startsWith('hair_female_two_tone_') || id.startsWith('hair_teen_female_two_tone_') ?
    rampTable(avatarHairRamps[variant === 'Black' && !id.startsWith('hair_female_two_tone_long_') ? 'Ash' : secondaryHair[variant]], [72, 113, 155, 195, 231]) : undefined;
  const ratios = family === 'skin' ? rgb(avatarSkinMidtones[variant]).map((value, index) =>
    value / rgb(avatarSkinMidtones[original])[index]) : undefined;
  for (let index = 0; index < pixels.length; index += 4) {
    if (!source[index + 3]) continue;
    const r = source[index];
    const g = source[index + 1];
    const b = source[index + 2];
    const pigment = r << 16 | g << 8 | b;
    if (id === 'hair_female_ponytail_back' && pigment === 0x29242e) continue;
    const point = index / 4;
    if (family === 'eye' && !iris(point % width, Math.floor(point / width), r, g, b)) continue;
    const brightness = luma(r, g, b);
    if (ramp) {
      const colors = accent && longHairAccents.has(pigment) ? accent : ramp;
      pixels.set(colors[Math.round(brightness)], index);
    } else {
      // Scale the freckle pigment with the underlying skin even for dark dots.
      const weight = id === 'freckles_male_natural' || id === 'freckles_female_natural' ? .88 :
        .24 + .76 * clamp((brightness - 17) / 155, 1);
      for (let channel = 0; channel < 3; channel++) {
        pixels[index + channel] = Math.round(clamp(source[index + channel] * (1 + (ratios[channel] - 1) * weight)));
      }
    }
  }
  return pixels;
}

if (!check) mkdirSync(new URL('layers/palettes/', root), { recursive: true });
let count = 0;
let bytes = 0;
const outputs = new Set();
for (const [id, asset] of Object.entries(avatarManifest.layers)) {
  const { palette, size, file } = asset;
  if (!palette?.variants.length) continue;
  const variants = onlyHairColor === undefined ? palette.variants :
    palette.family === 'hair' ? palette.variants.filter((variant) => variant === onlyHairColor) : [];
  if (!variants.length) continue;
  const source = readRgba(new URL(file, root), size);
  const [width, height] = size;
  // The same artwork keeps material-specific palette rules after a template refit.
  const artworkId = asset.slot === 'frontHair' || asset.slot === 'backHair' ?
    asset.sourceFile?.split('/').at(-1)?.replace(/\.png$/, '') ?? id : id;
  for (const variant of variants) {
    const target = new URL(avatarVariantFile(file, palette.family, variant), root);
    if (outputs.has(target.href)) throw Error(`Duplicate palette output: ${target.pathname}`);
    outputs.add(target.href);
    const recolored = recolor(artworkId, asset.slot, width, source, palette, variant);
    const encoded = encodeRgba(width, height, recolored, true);
    if (check) {
      if (!existsSync(target) || !readFileSync(target).equals(encoded)) throw Error(`Regenerate ${target.pathname}`);
      const onDisk = readRgba(target, size);
      let modified = 0;
      for (let index = 0; index < source.length; index += 4) {
        if (source[index + 3] !== onDisk[index + 3]) throw Error(`Alpha changed in ${target.pathname}`);
        if (source[index] === onDisk[index] && source[index + 1] === onDisk[index + 1] && source[index + 2] === onDisk[index + 2]) continue;
        modified++;
        if (palette.family === 'eye') {
          const point = index / 4;
          if (!irisMasks[id](point % width, Math.floor(point / width), source[index], source[index + 1], source[index + 2])) {
            throw Error(`Pixel outside the iris changed in ${target.pathname}`);
          }
        }
      }
      if (!modified) throw Error(`Palette has no visible effect in ${target.pathname}`);
    } else if (!existsSync(target) || !readFileSync(target).equals(encoded)) {
      writeFileSync(target, encoded);
    }
    count++;
    bytes += Buffer.byteLength(encoded);
  }
}
console.log(`${check ? 'Verified' : 'Generated'} ${count} independent PNG palette variants (${(bytes / 1024 / 1024).toFixed(2)} MiB).`);
