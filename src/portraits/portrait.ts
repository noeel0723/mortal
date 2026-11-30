import { noAccessories } from '../engine/appearance.ts';
import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { drawEarrings, drawGlasses, drawHat, drawNeckDetails } from './accessoryArt.ts';
import { drawFace, skinPalette } from './faceArt.ts';
import type { PortraitStage } from './faceArt.ts';
import { avatarBackgrounds } from './avatarPalettes.ts';
import { drawFringe, drawHairBehind } from './hairArt.ts';
import { mixColor, pixelCanvas } from './pixels.ts';
import type { Point } from './pixels.ts';
import { portraitSurface } from './portraitSurface.ts';
import type { Shades } from './portraitSurface.ts';
import { drawCollar, drawNeck, drawTorso } from './styleArt.ts';

export const portraitSize = 96;

const hairTones: Record<Appearance['hairColor'], Shades> = {
  Ink: [0x241c2d, 0x3b3043, 0x64536b], Chestnut: [0x442732, 0x744039, 0xac6550],
  Copper: [0x752435, 0xb44949, 0xec7e64], Honey: [0x755047, 0xb58454, 0xe5b676],
  Ash: [0x454052, 0x797384, 0xb9aab7], Plum: [0x3f243f, 0x6d415d, 0xaa6e8d],
};
const silver: Shades = [0x5b5261, 0x9b929d, 0xdad1d4];

// Measurements are shared by the hair, ears, eyes, glasses, neck and collars.
const stages: Record<PortraitStage, { width: number; height: number; offset: number; jaw: number; shoulders: number; collar: number }> = {
  infant: { width: 1.01, height: .78, offset: 9.7, jaw: .28, shoulders: .64, collar: 56 },
  child: { width: .98, height: .90, offset: 5, jaw: .17, shoulders: .78, collar: 58 },
  teen: { width: .96, height: .96, offset: 2, jaw: .11, shoulders: .83, collar: 60 },
  adult: { width: 1, height: 1, offset: 0, jaw: 0, shoulders: 1, collar: 60 },
  mature: { width: 1, height: 1, offset: 0, jaw: -.035, shoulders: 1, collar: 60 },
  elder: { width: .97, height: .98, offset: 1.4, jaw: -.08, shoulders: .92, collar: 60 },
};

export function portraitAge(age: number): PortraitStage {
  if (age < 3) return 'infant';
  if (age < 12) return 'child';
  if (age < 18) return 'teen';
  if (age < 45) return 'adult';
  if (age < 65) return 'mature';
  return 'elder';
}

const cache = new Map<string, string>();

export function portraitSrc(app: Appearance, age: number, gender: Gender = 'nonbinary') {
  const stage = portraitAge(age);
  const silhouette = stages[stage];
  const { width, height, offset, jaw, shoulders, collar } = silhouette;
  const { aging, wear } = app;
  const options = app.accessories ?? noAccessories;
  const headwear = wear?.hat ?? options.hat;
  const hat = headwear === 'ribbon-headband' || headwear === 'ribbon-bow' ? 'None' : headwear as Parameters<typeof drawHat>[1] | 'None';
  const glasses = (wear?.glasses ?? options.glasses) as Parameters<typeof drawGlasses>[1] | 'None';
  const steps = aging === undefined ? 0 : Math.max(0, Math.min(4, Math.floor((age - 39 - aging) / 8)));
  const gray = app.dyed ? 0 : aging === undefined ? (stage === 'elder' ? 3 : 0) : steps;
  const thinning = aging !== undefined && aging % 3 !== 0 && steps >= 2 ? steps - 1 : 0;
  const beard = !!app.beard && app.beard !== 'Clean Shaven' && age >= 16;

  const key = [stage, gender, app.skin, app.background, app.outfit, app.hair, app.hairColor, app.eyes, app.eyeColor, app.nose, app.mouth,
    hat, glasses, gray, thinning, steps, app.eyebrows, app.freckles, beard ? app.beard : '', app.tattoo, app.piercing,
    app.makeup, wear?.outfit, wear?.ear, wear?.neck].join('/');
  const cached = cache.get(key);
  if (cached) return cached;

  const genderWidth = gender === 'woman' ? .96 : gender === 'man' ? 1 : .98;
  const genderJaw = gender === 'woman' ? -.07 : gender === 'man' ? .02 : -.02;
  const genderShoulder = gender === 'woman' ? .90 : gender === 'man' ? 1 : .95;
  const pixel = portraitSize / 72;
  const coordinates = (x: number, y: number): Point => [Math.round(x * pixel), Math.round(y * pixel)];
  const headY = (y: number) => y * height + offset;
  const canvas = pixelCanvas(portraitSize, avatarBackgrounds[app.background]!);
  const head = portraitSurface(canvas, ([x, y]) => {
    const cheek = Math.max(0, Math.min(1, (y - 37) / 12, (58 - y) / 7));
    return coordinates(36 + (x - 36) * width * genderWidth * (1 + cheek * (jaw + genderJaw)), headY(y));
  });
  const body = portraitSurface(canvas, ([x, y]) => {
    const outer = Math.min(1, Math.max(0, (Math.abs(x - 36) - 7) / 16));
    const stretch = width * genderWidth * (1 - outer) + shoulders * genderShoulder * outer;
    return coordinates(36 + (x - 36) * stretch, headY(collar) + y - 60);
  });
  const skin = skinPalette(app.skin);
  const palette = hairTones[app.hairColor];
  const hair: Shades = [mixColor(palette[0], silver[0], gray / 4), mixColor(palette[1], silver[1], gray / 4),
    mixColor(palette[2], silver[2], gray / 4)];

  drawHairBehind(app.hair, head, hair, hat !== 'None', stage === 'infant');
  const adultMale = gender === 'man' && stage === 'adult';
  drawTorso(body, app, stage, adultMale);
  drawNeck(head, skin, stage);
  drawCollar(body, app, stage, adultMale);
  drawNeckDetails(head, app, skin);
  drawFace(head, app, skin, hair, stage, gender, beard, steps);
  drawEarrings(head, app);
  if (glasses !== 'None') drawGlasses(head, glasses);
  drawFringe(app.hair, head, hair, stage === 'infant', hat !== 'None', thinning);
  if (hat !== 'None') drawHat(head, hat);

  const src = canvas.png();
  if (cache.size >= 96) cache.delete(cache.keys().next().value!);
  cache.set(key, src);
  return src;
}
