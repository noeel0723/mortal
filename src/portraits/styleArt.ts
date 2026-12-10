import { styleItems } from '../data/personalStyle.ts';
import type { Appearance } from '../engine/appearance.ts';
import type { Skin } from './faceArt.ts';
import type { PortraitStage } from './portraitAge.ts';
import { mixColor } from './pixels.ts';
import { inset, mirror } from './portraitSurface.ts';
import type { Shades, Surface } from './portraitSurface.ts';
import type { Point } from './pixels.ts';

type OutfitId = { [K in keyof typeof styleItems]: typeof styleItems[K]['slot'] extends 'outfit' ? K : never }[keyof typeof styleItems];
type Cut = 'blazer' | 'crew' | 'knit' | 'coat' | 'zip' | 'wrap';
type Garment = { color: Shades; cut: Cut };
const basicOutfits: readonly Garment[] = [
  { color: [0x1b1823, 0x30303c, 0x575564], cut: 'blazer' },
  { color: [0x26354c, 0x466888, 0x80abc1], cut: 'zip' },
  { color: [0x263d39, 0x4a7161, 0xa6bb94], cut: 'knit' },
  { color: [0x39283e, 0x6d465f, 0xb27f8a], cut: 'coat' },
  { color: [0x49303e, 0xa66672, 0xd49b91], cut: 'crew' },
];
const maleBasicFallbacks: readonly Garment[] = [
  basicOutfits[0]!, basicOutfits[1]!,
  { color: [0x292830, 0xded8d4, 0xf4eee6], cut: 'crew' },
  { color: [0x1c1a20, 0x38373e, 0xa9a0a0], cut: 'coat' },
  { color: [0x504d57, 0x96939b, 0xddd4d2], cut: 'zip' },
];
const wardrobeCuts: Record<OutfitId, Cut> = {
  'canvas-crew': 'crew', 'harbor-suit': 'blazer', 'track-zip': 'zip', 'night-pass': 'coat',
  'shop-coat': 'coat', 'festival-wrap': 'wrap', 'velvet-collar': 'blazer',
  'casual-tee': 'crew', 'ferrari-jacket': 'zip', 'itadori-hoodie': 'coat', 'jester-hoodie': 'zip',
  'korean-tshirt': 'blazer', 'leather-jacket': 'coat', 'manchester-united': 'crew', 'spidey-hoodie': 'coat',
  'spidey-shirt': 'crew', 'white-hoodie': 'coat', 'white-sweatshirt': 'zip',
  'female-bape-hoodie': 'zip', 'female-blue-dress': 'wrap', 'female-formal-shirt': 'blazer', 'female-black-halter': 'wrap',
  'female-fur-hoodie': 'coat', 'female-newjeans-jersey': 'crew', 'female-off-shoulder': 'wrap',
  'female-sailor-tee': 'crew', 'female-sports-bra': 'crew',
  'black-jacket': 'zip', 'brown-jacket': 'coat', 'planet-jacket': 'zip', 'polo-ralph-lauren': 'blazer',
  'tie-tshirt': 'blazer', 'classic-tshirt': 'crew', 'ucurse-jacket': 'zip', 'winter-jacket': 'coat',
  'female-blouse': 'wrap', 'female-blouse-vintage': 'wrap', 'female-brown-jacket': 'coat',
  'female-busta-jacket': 'zip', 'female-ferrari': 'zip', 'female-hoodie': 'coat', 'female-jacket': 'zip',
  'female-luxury-tee-ysl': 'crew', 'female-planet-jacket': 'zip', 'female-ralph-lauren': 'blazer',
  'female-spidergwen': 'coat', 'female-trench-jacket': 'coat',
  'youth-choengsam-jacket': 'wrap', 'youth-hoodie-dogpatch': 'coat', 'youth-hoodie-miles': 'coat',
  'youth-jacket': 'zip', 'youth-jersey-football': 'crew', 'youth-puffer-jacket': 'zip',
  'infant-hoodie-bear': 'coat', 'infant-puffer-jacket': 'zip', 'infant-blue-hoodie': 'coat', 'infant-teddy-jacket': 'coat',
};
const kind = (app: Appearance): OutfitId | undefined => app.wear?.outfit as OutfitId | undefined;

function garment(app: Appearance, stage: PortraitStage, adultMale: boolean): Garment {
  const owned = kind(app);
  const basic = adultMale ? maleBasicFallbacks : basicOutfits;
  const selected: Garment = owned ? { color: styleItems[owned].palette, cut: wardrobeCuts[owned] } : basic[app.outfit % basic.length]!;
  if (stage === 'infant' || stage === 'child' && selected.cut === 'blazer') {
    return { ...selected, cut: 'crew' };
  }
  return selected;
}

const garmentOutline: readonly Point[] = [[-1,80],[4,71],[10,66],[16,63],[25,60],[29,55],[43,55],[47,60],
  [56,63],[62,66],[68,71],[73,80],[73,84],[-1,84]];
const shirt = 0xf2e5d3;
const shirtShade = 0xc5b8b7;

export function drawTorso(body: Surface, app: Appearance, stage: PortraitStage, adultMale: boolean) {
  const { color: [shadow, mid, light], cut } = garment(app, stage, adultMale);
  const edge = mixColor(shadow, 0x1d1623, .62);
  const fold = mixColor(shadow, mid, .52);
  body.shape(garmentOutline, edge);
  body.shape(inset(garmentOutline, 36, 68, .972, .96), shadow);
  for (const flip of [false, true]) {
    const points = (shape: readonly Point[]) => flip ? mirror(shape) : shape;
    body.shape(points([[1,81],[6,73],[13,67],[20,64],[28,61],[33,67],[33,83],[5,83]]), mid);
    body.shape(points([[8,74],[12,68],[17,66],[24,64],[22,67],[17,69],[14,70],[12,75]]), mixColor(mid, light, .33));
    body.stroke(points([[13,81],[14,74],[16,70],[20,68]]), fold, 1.65);
    body.stroke(points([[21,83],[22,77],[21,74]]), fold, 1.15);
  }
  // The fold on the right shoulder follows the same upper-left light as the face and hair.
  body.shape([[49,64],[54,65],[60,68],[64,73],[64,76],[60,72],[55,69]], fold);
  if (cut === 'zip') {
    body.stroke([[15,67],[24,63],[30,62]], light, 1.25);
    body.stroke(mirror([[15,67],[24,63],[30,62]]), light, 1.25);
  }
  if (cut === 'coat') {
    body.shape([[17,69],[26,68],[27,73],[23,75],[17,74]], shadow);
    body.stroke([[17,69],[25,69]], mixColor(mid, light, .48), 1.2);
    body.mark(20.5, 70, 1.25, 1.1, light);
  }
  if (cut === 'knit') {
    for (const x of [9, 14, 19, 24, 48, 53, 58, 63]) {
      body.stroke([[x,72],[x+1,78]], fold, .85);
    }
  }
  if (stage === 'infant') {
    const wrap = mixColor(mid, 0xf3decb, .57);
    const binding = mixColor(wrap, shadow, .44);
    body.shape([[8,77],[14,68],[21,64],[29,61],[43,61],[51,64],[59,69],[66,78],[65,85],[12,85]], binding);
    body.shape([[12,78],[16,70],[23,65],[32,61],[43,62],[53,66],[59,71],[62,79],[62,84],[15,84]], wrap);
    body.shape([[14,72],[20,67],[24,65],[34,70],[48,76],[57,83],[35,83],[24,79]], mixColor(wrap, shadow, .21));
    body.stroke([[19,69],[27,69],[34,71],[45,76],[54,82]], binding, 1.1);
    body.stroke([[46,66],[53,70],[56,73]], mixColor(wrap, 0xf3decb, .62), 1.25);
  }
}

export function drawNeck(head: Surface, skin: Skin, stage: PortraitStage) {
  const turn = stage === 'infant' ? 56 : stage === 'child' ? 58 : 60;
  const neck: Point[] = [[29,46],[43,46],[43,turn - 3],[45.5,turn],[43,turn+2],[36,turn+4],[29,turn+1],[26,turn],[29,turn-3]];
  head.shape(neck, skin.edge);
  head.shape(inset(neck, 36, 50, .89, .92), skin.base);
  head.shape([[30,48],[42,48],[42,turn-1],[38,turn+.25],[34,turn-1],[30,turn-3]], skin.blush);
  head.shape([[30,49],[42,49],[42,53],[40,55],[36,57],[33,56],[30,54]], skin.shadow);
  if (stage !== 'infant') {
    head.stroke([[32,57],[33,turn]], mixColor(skin.base, skin.light, .65), 1.2);
    head.stroke([[41,56],[41,turn]], mixColor(skin.blush, skin.shadow, .45), 1.05);
  }
}

export function drawCollar(body: Surface, app: Appearance, stage: PortraitStage, adultMale: boolean) {
  const { color: [shadow, mid, light], cut } = garment(app, stage, adultMale);
  const fold = mixColor(shadow, mid, .56);
  const seam = mixColor(shadow, 0x15101e, .53);
  if (stage === 'infant') {
    body.stroke([[28,59],[32,61],[36,62],[40,61],[44,59]], mixColor(mid, 0xf3decb, .44), 1.25);
    return;
  }
  if (cut === 'blazer') {
    body.shape([[28,56],[32,60],[36,62],[41,60],[44,56],[45,62],[43,80],[29,80],[26,62]], seam);
    body.shape([[29,57],[33,60],[36,61],[40,60],[43,57],[44,62],[41,78],[31,78],[28,63]], shirtShade);
    body.shape([[30,58],[33,61],[36,62],[40,61],[43,58],[43,62],[41,65],[37,63],[33,67],[28,62]], shirt);
    body.shape([[34,62],[38,62],[40,65],[38,68],[40.5,80],[33,80],[35,68],[33,65]], seam);
    body.shape([[35,63],[38,63],[38.5,66],[36,67],[33.8,65]], mid);
    for (const flip of [false, true]) {
      const points = (shape: readonly Point[]) => flip ? mirror(shape) : shape;
      body.shape(points([[27,58],[30,66],[29,70],[32,78],[24,73],[24,69],[20,68],[24,61]]), shadow);
      body.stroke(points([[27,59],[28,63],[29,66],[27.7,69],[31,76]]), mixColor(mid, light, .4), 1.0);
    }
    if (kind(app) === 'velvet-collar') body.mark(45.5,68.3,4,1.6, light);
    return;
  }
  if (cut === 'wrap') {
    body.shape([[27,57],[37,64],[45,58],[50,62],[42,68],[53,74],[34,82],[28,74],[35,68],[23,62]], shadow);
    body.stroke([[25,61],[32,65],[41,69],[51,74]], light, 1.55);
    body.stroke([[47,61],[42,65],[38,66]], light, 1.2);
    return;
  }
  if (cut === 'coat' || cut === 'zip') {
    body.shape([[28,56],[32,60],[36,62],[40,60],[44,56],[48,61],[43,64],[42,80],[30,80],[30,65],[24,62]], shadow);
    body.stroke([[26,61],[29,58],[33,61.8],[36,63],[39,61.8],[43,58],[46,61]], mixColor(mid, light, .58), 1.5);
    if (cut === 'zip') {
      body.stroke([[36,63],[36,80]], seam, 1.7);
      body.stroke([[36,65],[36,80]], light, .65);
      body.mark(35.3,64.5,1.5,2.2,light);
    } else {
      body.stroke([[35.5,65],[36,80]], fold, 2.25);
      body.mark(35.5,68,1.2,1.0,light);
      body.mark(35.5,72,1.2,1.0,light);
      body.mark(kind(app) === 'shop-coat' ? 48 : 44,69,4,1.45, light);
    }
    return;
  }
  const collar: Point[] = [[27,58],[32,60.5],[36,62],[41,60.5],[45,58],[46,61],[42,64],[36,66],[30,64],[26,61]];
  body.shape(collar, shadow);
  body.stroke([[27,60],[31,62.5],[36,64],[41,62.5],[45,60]], mixColor(mid, light, .76), 1.55);
  if (cut === 'knit') {
    for (const x of [29, 32, 35, 38, 41]) body.mark(x, 62 + (3 - Math.abs(x-36) * .42), 1, 1.1, shadow);
  }
  if (kind(app) === 'canvas-crew') body.mark(49,68.5,3,1.2,light);
}
