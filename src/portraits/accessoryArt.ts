import { styleItems } from '../data/personalStyle.ts';
import type { Accessories, Appearance } from '../engine/appearance.ts';
import type { Skin } from './faceArt.ts';
import { mixColor } from './pixels.ts';
import type { Point } from './pixels.ts';
import { inset, mirror } from './portraitSurface.ts';
import type { Shades, Surface } from './portraitSurface.ts';

type Hat = { crown: readonly Point[]; brim: readonly Point[]; color: Shades };
const capForm: readonly Point[] = [[15,23],[16,17],[20,11],[28,7],[43,6],[51,9],[55,15],[56,22],[49,24],[27,25]];
const visor: readonly Point[] = [[19,22],[32,20],[46,20],[57,22],[64,25],[61,28],[50,28],[40,26],[25,27]];
const bucketForm: readonly Point[] = [[18,22],[24,8],[32,7],[44,7],[51,9],[54,21],[51,24],[22,25]];
const bucketEdge: readonly Point[] = [[18,20],[28,20],[52,20],[61,25],[62,28],[52,28],[38,26],[24,28],[12,30],[10,27]];
const sunCrown: readonly Point[] = [[18,22],[22,14],[29,10],[41,9],[49,12],[53,17],[55,22]];
const sunBrim: readonly Point[] = [[6,25],[16,21],[28,20],[45,20],[60,22],[66,25],[68,28],[62,31],[50,28],[28,28],[13,31],[7,29]];
type WardrobeHat = { [K in keyof typeof styleItems]: typeof styleItems[K]['slot'] extends 'hat' ? K : never }[keyof typeof styleItems];
type DecorativeHair = 'ribbon-headband' | 'ribbon-bow';
const hats = {
  'Ferrari Edition Cap': { crown: capForm, brim: visor, color: [0x74313c, 0xc64543, 0xe87760] },
  'Knit Beanie': { crown: [[14,25],[15,18],[19,12],[24,8],[33,6],[42,6],[50,10],[54,14],[57,21],[58,25]],
    brim: [[15,21],[25,20],[47,20],[57,21],[58,26],[53,28],[22,28],[15,26]], color: [0x35464d, 0x5a7b68, 0x92ae88] },
  'Bucket Hat': { crown: bucketForm, brim: bucketEdge, color: [0x7d6654, 0xb89a70, 0xe3c293] },
  Fedora: { crown: [[20,23],[22,13],[27,8],[31,7],[38,11],[45,8],[49,10],[52,15],[54,23]],
    brim: [[12,25],[18,22],[29,20],[52,21],[63,23],[66,26],[60,28],[46,27],[25,28],[15,28]], color: [0x322736, 0x645566, 0xaf857c] },
  'Sun Hat': { crown: sunCrown, brim: sunBrim, color: [0x92603f, 0xd1a368, 0xf1d394] },
  'Black Cap': { crown: capForm, brim: visor, color: [0x1b1921, 0x373441, 0x76707d] },
  'White Cap': { crown: capForm, brim: visor, color: [0x9c8794, 0xe2d4d6, 0xf9efe7] },
  'New Era Cap': { crown: capForm, brim: visor, color: [0x274438, 0xc3b499, 0xf2e7cb] },
  'rain-crown': { crown: capForm, brim: visor, color: styleItems['rain-crown'].palette },
  'lookout-hat': { crown: bucketForm, brim: bucketEdge, color: styleItems['lookout-hat'].palette },
  'ducati-cap': { crown: capForm, brim: visor, color: styleItems['ducati-cap'].palette },
  'ferrari-racing-cap': { crown: capForm, brim: visor, color: styleItems['ferrari-racing-cap'].palette },
  'monsters-university-cap': { crown: capForm, brim: visor, color: styleItems['monsters-university-cap'].palette },
  'mugiwara-straw-hat': { crown: sunCrown, brim: sunBrim, color: styleItems['mugiwara-straw-hat'].palette },
  'nba-snapback': { crown: capForm, brim: visor, color: styleItems['nba-snapback'].palette },
  'spidey-cap': { crown: capForm, brim: visor, color: styleItems['spidey-cap'].palette },
  'french-beret': { crown: sunCrown, brim: visor, color: styleItems['french-beret'].palette },
} satisfies Record<Exclude<Accessories['hat'], 'None'> | Exclude<WardrobeHat, DecorativeHair>, Hat>;

type Frame = { lens: readonly Point[]; rim: number; tint?: number; weight?: number; trim?: number };
type WardrobeGlasses = { [K in keyof typeof styleItems]: typeof styleItems[K]['slot'] extends 'glasses' ? K : never }[keyof typeof styleItems];
const existingFrames = {
  'Tony Stark Glasses': { lens: [[20,30],[23,28.7],[33.7,28.9],[34.7,30.5],[33.8,36.8],[30.3,38.5],[24.9,38.2],[21,35.9]],
    rim: 0x54414c, tint: 0x406789, weight: .48, trim: 0xc8a477 },
  'Round Frames': { lens: [[21.3,30.4],[24,28.2],[30,28],[33.3,30],[34.5,34.4],[32.5,38],[29.5,39.5],[24.4,38.9],[21.3,36.5],[20.6,33.7]],
    rim: 0x6e463c, trim: 0xc49869 },
  Aviators: { lens: [[19.5,30.4],[23.4,28.7],[33.8,28.5],[35,31.1],[34,35.8],[31.1,39.7],[27.8,40.4],[22.8,38.7],[20.3,35.3]],
    rim: 0x67504a, tint: 0x434754, weight: .66, trim: 0xb79b6f },
  'Square Frames': { lens: [[20.7,28.8],[33.7,28.8],[34.9,30.1],[34,37.3],[32.6,38.7],[21.9,38.4],[20.5,36.7]],
    rim: 0x2e293a },
  'Cat-Eye Frames': { lens: [[19.4,27.7],[23.5,28.5],[28.5,29.2],[34.2,30.1],[34.3,33.2],[32.4,37.8],[28.5,39.1],[23.1,37.1],[21,34]],
    rim: 0x71384c, trim: 0xcf8685 },
  'Prescription Frames': { lens: [[20.9,30.2],[23,28.5],[32.6,28.5],[34.8,30.9],[33.7,36.4],[32,38.6],[23.2,38.6],[21,35.8]],
    rim: 0x405266, trim: 0x8799a9 },
  'tide-frames': { lens: [[20.8,29.4],[23.5,28],[32.2,28],[34.5,30.4],[34.1,36.6],[31.3,38.4],[23.6,38.1],[21,35.8]],
    rim: styleItems['tide-frames'].palette[0], trim: styleItems['tide-frames'].palette[1] },
  'dusk-frames': { lens: [[19.8,29.5],[23.1,28],[33.5,28],[34.8,29.8],[34.2,35.5],[31.7,37.7],[24,38],[20.9,35.7]],
    rim: styleItems['dusk-frames'].palette[0], tint: styleItems['dusk-frames'].palette[1], weight: .69, trim: styleItems['dusk-frames'].palette[2] },
} as const;
const frames = {
  ...existingFrames,
  'oval-gold-frames': { ...existingFrames['Round Frames'], rim: styleItems['oval-gold-frames'].palette[0], trim: styleItems['oval-gold-frames'].palette[1] },
  'rose-clear-frames': { ...existingFrames['Cat-Eye Frames'], rim: styleItems['rose-clear-frames'].palette[0], trim: styleItems['rose-clear-frames'].palette[1] },
} satisfies Record<Exclude<Accessories['glasses'], 'None'> | WardrobeGlasses, Frame>;

export function drawHat(head: Surface, key: keyof typeof hats) {
  const { crown, brim, color: [deep, main, light] } = hats[key];
  const edge = mixColor(deep, 0x251827, .45);
  head.shape(crown, edge);
  head.shape(inset(crown, 36, 20, .96, .92), deep);
  head.clip(crown, () => {
    head.shape([[17,22],[19,17],[23,12],[29,9],[37,8],[45,8],[49,11],[52,15],[52,21],[46,23],[27,23]], main);
    head.stroke([[21,16],[26,12],[34,10],[41,10]], mixColor(main, light, .67), 1.4);
    head.stroke([[49,11],[47,16],[47,21]], deep, .9);
    if (key === 'Knit Beanie') {
      for (const x of [22,26,30,34,38,42,46,50]) head.stroke([[x - (x - 36) * .24, 11],[x,21]], light, .65);
    }
    if (key === 'Ferrari Edition Cap') {
      head.shape([[33,13],[39,13],[39,17],[36,20],[33,17]], 0xf1c06c);
      head.mark(35,14.7,1.6,2.6,0x402b35);
    }
  });
  head.shape(brim, edge);
  head.shape(inset(brim, 37, 23, .959, .75), deep);
  head.stroke([[20,23],[29,22],[43,22],[51,23],[55,24]], mixColor(main, light, .4), 1);
  head.stroke([[42,26],[50,26.5],[57,26]], mixColor(deep, main, .72), .78);
}

export function drawGlasses(head: Surface, key: keyof typeof frames) {
  const { lens, rim, tint, weight, trim }: Frame = frames[key];
  head.stroke([[16,32],[20.5,31]], rim, 1.25);
  head.stroke([[51.5,31],[56,32]], rim, 1.25);
  head.stroke([[33.8,31.8],[36,30.9],[38.2,31.8]], rim, 1.1);
  if (key === 'Aviators') head.stroke([[33,29],[39,29]], rim, .8);
  for (const flip of [false, true]) {
    const points = flip ? mirror(lens) : lens;
    if (tint !== undefined) {
      head.tint(points, tint, weight ?? .5);
      head.tint(flip ? mirror([[22,31],[30,29],[32,30],[23,33]]) : [[22,31],[30,29],[32,30],[23,33]], 0xe9cbd0, .39);
    }
    head.stroke([...points, points[0]!], rim, key === 'Square Frames' ? 1.12 : .92);
    if (trim) {
      const reflection: readonly Point[] = [[22.2,29.8],[25.5,28.9],[29,28.9]];
      head.stroke(flip ? mirror(reflection) : reflection, trim, .55);
    }
  }
}

export function drawNeckDetails(head: Surface, app: Appearance, skin: Skin) {
  const tattoo = mixColor(skin.base, 0x37435a, .67);
  if (app.tattoo === 'sprig') {
    head.stroke([[31,59.9],[33.1,56.2],[34.4,54.7]], tattoo, .73);
    head.stroke([[32.3,58.2],[30.9,56.6]], tattoo, .78);
    head.stroke([[33.3,56.6],[35.2,57]], tattoo, .7);
  } else if (app.tattoo === 'comet') {
    head.shape([[38.2,55],[39.4,54.2],[40.4,55.3],[39.6,56.3]], tattoo);
    head.stroke([[38.1,55.4],[36.4,56.8],[36,58.2]], tattoo, .64);
  } else if (app.tattoo === 'waves') {
    head.stroke([[31.5,58.4],[33.5,57.5],[35.6,58.8],[37.8,57.7],[40.3,58.6]], tattoo, .8);
    head.stroke([[33.8,59.4],[36,60],[38.4,59.4]], tattoo, .62);
  }
  const necklace = app.wear?.neck;
  if (necklace) {
    const [dark, mid, light] = styleItems[necklace].palette;
    head.stroke([[28.7,58.8],[31.3,60.6],[36,64.5],[41.3,60.6],[43,58.8]], dark, 1.25);
    head.stroke([[29.4,59.3],[32.7,61.8],[35.9,64],[39.4,62.1],[42,59.9]], mid, .7);
    head.shape(necklace === 'moon-chain' ? [[34.8,63.5],[36.3,63.8],[38,64.3],[37.7,66.3],[36.1,67.4],[34.5,66.3]] :
      [[34.6,63.5],[37.6,63.5],[37.6,66.5],[34.6,66.5]], dark);
    head.mark(35.1, 64.6, 1.6, 1.45, light);
  }
}

export function drawEarrings(head: Surface, app: Appearance) {
  const ear = app.wear?.ear;
  if (ear) {
    const [dark, mid, light] = styleItems[ear].palette;
    for (const x of [17.5, 54.5]) {
      head.stroke([[x,39.7],[x,41]], mid, .85);
      head.shape([[x-.85,40.7],[x+.7,40.7],[x+1.6,42.25],[x+.05,ear === 'seed-earclips' ? 44.15 : 43.65],[x-1.55,42.3]], dark);
      head.shape([[x-.78,41.45],[x+.55,41.45],[x+.77,42.4],[x,43.25],[x-.76,42.25]], mid);
      head.mark(x - .45, 41.55, .9, .8, light);
    }
  }
  if (app.piercing === 'stud' || app.piercing === 'gem') {
    const gem = app.piercing === 'gem';
    const y = gem ? 36.7 : 40.3;
    head.shape([[54.6,y-1],[55.9,y],[54.6,y+1.3],[53.5,y]], 0x41536f);
    head.mark(54.2, y - .35, .95, .85, gem ? 0x8fd6de : 0xeddfcf);
  } else if (app.piercing === 'ring') {
    head.stroke([[53.9,40.2],[55.5,40.7],[55.95,42.55],[54.7,43.7],[53.4,43.3],[53.1,41.5],[53.9,40.2]], 0x87534a, 1);
    head.stroke([[54.7,40.7],[55.25,42.35],[54.6,43.1]], 0xe3ad75, .75);
  }
}
