import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { mixColor } from './pixels.ts';
import type { Point } from './pixels.ts';
import { inset, mirror } from './portraitSurface.ts';
import type { Shades, Surface } from './portraitSurface.ts';

export type PortraitStage = 'infant' | 'child' | 'teen' | 'adult' | 'mature' | 'elder';
export type Skin = { edge: number; shadow: number; blush: number; base: number; light: number };

const skinTones = [
  [0xa96264, 0xf4c7af, 0xffdfc6], [0xa95a52, 0xeeb38f, 0xffceab], [0x9a503e, 0xd99c73, 0xf4b88e],
  [0x824845, 0xbc815c, 0xd8a079], [0x683a3b, 0x975f4c, 0xb88160], [0x583037, 0x7c4c42, 0xa16d56],
] as const;
export function skinPalette(index: number): Skin {
  const [shadow, base, light] = skinTones[index]!;
  return { shadow, base, light, edge: mixColor(shadow, 0x251720, .68), blush: mixColor(shadow, light, .57) };
}

const headOutline: readonly Point[] = [[18,29],[18,24],[20,19],[23,15],[29,12],[33,11],[40,11],[46,13],[51,17],[54,22],
  [55,28],[54,35],[53,42],[50,46],[46,50],[41,53],[38,54],[34,54],[30,52],[25,48],[21,44],[19,39]];
const headLight: readonly Point[] = [[20,29],[21,23],[24,18],[29,15],[34,13],[40,13],[46,16],[50,20],[52,27],[52,33],
  [51,41],[48,45],[44,49],[39,52],[35,52],[31,50],[26,46],[23,42],[21,37]];
const ear: readonly Point[] = [[19,34],[16,33],[14.5,35],[15,39],[17,42],[20,43],[22,42],[21,37]];

const eyeShape: Record<Appearance['eyes'], { upper: readonly Point[]; lower: readonly Point[] }> = {
  Almond: { upper: [[-5,0],[-3.4,-2.15],[1,-2.75],[4,-1.45],[5,0]], lower: [[5,.3],[3.6,2.7],[1,3.5],[-2.6,3.1],[-4.3,1.9],[-5,0]] },
  Round: { upper: [[-4.9,0],[-3.7,-2.45],[-1.5,-3.5],[2.3,-3.4],[4.5,-1.7],[5.15,.15]], lower: [[5,1],[3.4,3.8],[-.4,4.35],[-3.6,3.1],[-5,0]] },
  Sharp: { upper: [[-5,-.5],[-2.6,-2.4],[1.8,-2.5],[5,.4]], lower: [[4.9,.95],[2.7,2.5],[-1.9,2.5],[-4.15,1.15],[-5,-.5]] },
  Soft: { upper: [[-5,.9],[-3.4,-1.7],[-.1,-2.7],[3.1,-1.7],[5,-.5]], lower: [[4.9,.8],[3.1,3.05],[-1,3.65],[-3.9,2.55],[-5,.9]] },
};
const irises: Record<Appearance['eyeColor'], Shades> = {
  Brown: [0x5d2a25, 0x9e6343, 0xdc9c61], Blue: [0x253e55, 0x568cab, 0x9ad6e0],
  Green: [0x314f43, 0x6c9b69, 0xc8d98f], Gray: [0x3c4056, 0x8897ad, 0xc5d8dc],
  Amber: [0x684027, 0xc18a42, 0xffd77e], Violet: [0x47314f, 0x876dae, 0xd2a3dd],
};
const eyeWhite = 0xfff1df;
const lash = 0x261725;

function drawEye(head: Surface, app: Appearance, skin: Skin, hair: Shades, stage: PortraitStage, gender: Gender, right: boolean) {
  const early = stage === 'infant' || stage === 'child';
  const wide = stage === 'infant' ? 1.13 : stage === 'child' ? 1.06 : gender === 'woman' ? 1.06 : 1;
  const tall = stage === 'infant' ? 1.29 : early ? 1.18 : stage === 'elder' ? .89 : stage === 'teen' || gender === 'woman' ? 1.12 : 1;
  const x = right ? 45.6 : 26.4;
  const y = 33;
  const points = (shape: readonly Point[]): Point[] => shape.map(([dx, dy]) => [x + (right ? -dx : dx) * wide, y + dy * tall]);
  const { upper, lower } = eyeShape[app.eyes];
  const opening = [...upper, ...lower];
  const contour = points(opening);
  const [rim, iris, glint] = irises[app.eyeColor];

  head.stroke(points(upper.map(([u, v]) => [u, v - 1.4])), skin.blush, 1.45);
  if (app.makeup) {
    head.stroke(points(upper.map(([u, v]) => [u, v - 1.2])), mixColor(skin.shadow, 0xa65875, .65), 1.7);
  }
  head.shape(contour, eyeWhite);
  head.clip(contour, () => {
    head.shape(points([[-2.7,-2.9],[1.9,-2.9],[3,-.9],[2.75,2.5],[1.3,4],[-1.8,3.9],[-3,2],[-3.15,-.9]]), rim);
    head.shape(points([[-2.2,-1.9],[1.7,-2],[2.25,-.4],[1.95,2.1],[.6,3.7],[-1.25,3.35],[-2.35,1.6]]), iris);
    head.shape(points([[-1.9,1.45],[-.7,2.1],[.8,2.05],[1.8,.85],[1.8,2.6],[.4,3.5],[-1.25,3.05]]), glint);
    head.shape(points([[-1.1,-2],[.75,-2],[1.05,-.8],[.8,1.3],[-.75,1.3],[-1.25,.4]]), lash);
    // Catchlights stay on the same side of both irises.
    head.mark(x - 1.65, y - 1.45, 1.4, 1.25, 0xfff8eb);
    head.mark(x + .95, y + 1.4, .8, .75, mixColor(glint, eyeWhite, .5));
    head.stroke(points(upper.map(([u, v]) => [u, v + .8])), skin.blush, .65);
  });
  head.stroke(points(lower), mixColor(skin.shadow, lash, .24), .68);
  head.stroke(points(upper), lash, gender === 'woman' && !early ? 1.45 : 1.13);
  if (gender === 'woman' && !early) {
    head.shape(points([[-6.05,-.45],[-4.45,-.2],[-3.5,-1.55],[-4.45,1.15]]), lash);
  }

  if (stage === 'infant') return;
  const arch = app.eyebrows === 'Straight' ? -5.2 : app.eyebrows === 'Arched' ? -7.25 : -6.3;
  head.shape(points([[-4.5,-4.25],[-2.4,arch],[.3,arch-.35],[4.6,-4.9],[4.4,-4],[-.2,arch+1.2],[-2.4,arch+1.15]]),
    mixColor(hair[0], skin.shadow, early ? .37 : .23));
}

function drawBeard(head: Surface, app: Appearance, hair: Shades, skin: Skin) {
  const beard = app.beard;
  if (!beard || beard === 'Clean Shaven') return;
  const [shadow, mid] = hair;
  const shade = mixColor(shadow, skin.shadow, .27);
  const edge = mixColor(shadow, skin.edge, .53);
  const line: readonly Point[] = [[21,38],[24,43],[29,47],[34,49],[39,49],[45,47],[49,43],[52,38],[52,44],
    [49,49],[44,53],[39,55],[34,56],[29,54],[24,50],[21,45]];
  if (beard === 'Light Stubble' || beard === 'Heavy Stubble') {
    head.clip(headOutline, () => {
      head.tint(line, shadow, beard === 'Light Stubble' ? .13 : .29);
      for (const [x, y] of [[24,43],[26,45],[27,48],[29,46],[30,50],[33,52],[35,50],[37,52],[40,51],[43,50],[45,47],[47,46],[49,43]] as const) {
        head.mark(x, y, .8, .9, mixColor(skin.shadow, shade, beard === 'Light Stubble' ? .24 : .6));
      }
    });
  }
  if (beard === 'Short Beard' || beard === 'Full Beard') {
    const full = beard === 'Full Beard';
    const form: Point[] = [[21,38],[24,43],[28,46],[33,48],[39,48],[44,46],[49,43],[52,38],[52,44],[50,49],
      [46,53],[42,full ? 57 : 54],[37,full ? 59 : 56],[32,full ? 57 : 55],[27,52],[23,48],[21,44]];
    head.shape(form, edge);
    head.shape(inset(form, 36, 47, .95, .94), shade);
    head.clip(form, () => {
      const glint = mixColor(mid, shade, .44);
      head.stroke([[23,43],[26,48],[31,52],[35,54]], glint, 1.45);
      head.stroke([[29,49],[33,52],[38,53],[42,52],[47,47]], glint, 1.05);
      if (full) head.stroke([[31,54],[36,56.5],[39,57],[44,54]], glint, 1.4);
    });
  }
  if (beard === 'Goatee') {
    head.shape([[31,47.5],[35,48.5],[39,48],[42,47.5],[41,52],[38,55],[34,54],[32,51]], edge);
    head.shape([[33,49],[38,49],[40,48.7],[39,52],[37,53.4],[34,52]], shade);
  }
  if (beard === 'Mustache' || beard === 'Full Beard') {
    head.shape([[29,45.2],[31.5,43.6],[35,43.2],[36.8,44],[39,43.3],[42,43.8],[44,45.4],[41.5,46],[38,45.1],[36.4,45.5],
      [35,45.05],[32,46],[29.2,46]], edge);
    head.stroke([[31,45],[34.7,44],[36.3,44.8],[38.8,44],[42,45]], mixColor(mid, shade, .44), .75);
  }
}

export function drawFace(head: Surface, app: Appearance, skin: Skin, hair: Shades, stage: PortraitStage, gender: Gender, beard: boolean, aging: number) {
  const { edge, shadow, blush, base, light } = skin;
  for (const right of [false, true]) {
    const points = (shape: readonly Point[]) => right ? mirror(shape) : shape;
    head.shape(points(ear), edge);
    head.shape(points(inset(ear, 18.7, 37.7, .73, .78)), blush);
    head.stroke(points([[16.4,36],[18.3,35.4],[19.5,37],[18.6,38.2],[19.4,40.4]]), shadow, 1.3);
    head.mark(right ? 54.5 : 16.5, 39, 1.2, 1.1, light);
  }
  head.shape(headOutline, edge);
  head.shape(inset(headOutline, 36.4, 32.5, .961, .967), blush);
  head.shape(headLight, base);
  head.shape([[22,31],[23,25],[27,20],[34,17],[41,17],[48,22],[50,28],[50,35],[46,40],[41,44],
    [40,50],[36,51],[31,48],[27,44],[24,39]], mixColor(base, light, .57));
  head.shape([[22,30],[21,26],[24,20],[27,18],[29,19],[25,23],[24,29]], light);
  head.shape(mirror([[22,30],[21,26],[24,20],[27,18],[29,19],[25,23],[24,29]]), mixColor(light, base, .36));
  const young = stage === 'infant' || stage === 'child';
  if (young || app.makeup) {
    const cheek = [[22,37],[25,36.4],[29,37.3],[29.5,39.5],[25.2,40.5],[22.6,39.5]] as const;
    const tone = mixColor(base, app.makeup ? 0xb34c73 : shadow, app.makeup ? .42 : .33);
    head.shape(cheek, tone);
    head.shape(mirror(cheek), tone);
  }
  drawEye(head, app, skin, hair, stage, gender, false);
  drawEye(head, app, skin, hair, stage, gender, true);

  if (app.freckles === 'Freckles') {
    for (const [x, y] of [[24,39],[27,38.5],[29,40],[31,39],[34,39.5],[38,39.5],[42,39],[44,40.1],[47,38.5],[49,39.4]] as const) {
      head.mark(x, y, .95, .88, mixColor(shadow, base, .25));
    }
  }
  if (stage === 'mature' || stage === 'elder' || aging >= 2) {
    for (const faceLine of [[[22,37],[24,39],[27,39.3]], [[31,43],[29.5,44.5],[29.1,46.4]]] as const) {
      head.stroke(faceLine, mixColor(blush, shadow, .28), .75);
      head.stroke(mirror(faceLine), mixColor(blush, shadow, .28), .75);
    }
  }
  if (stage === 'elder') {
    head.stroke([[28,24],[32,23],[40,23],[44,24]], blush, .8);
    head.stroke([[31,21],[40,21]], mixColor(base, blush, .68), .7);
    head.stroke([[22.8,40.6],[27,41.4]], blush, .75);
    head.stroke([[45,41.4],[49.2,40.6]], blush, .75);
  }

  const nose = (app.nose === 'Wide' ? 2.8 : app.nose === 'Button' ? 1.45 : 1.9) * (stage === 'infant' ? .76 : 1);
  const noseY = app.nose === 'Upturned' ? 39.8 : 41.2;
  if (app.nose === 'Straight') head.stroke([[36.1,37],[35.4,39.6],[35.6,41]], blush, .78);
  head.shape([[36-nose,noseY-.65],[36+nose,noseY-.65],[37.05,noseY+1.2],[35.2,noseY+1.3]], mixColor(shadow, base, .37));
  head.mark(35.1, noseY - 1.05, 1.6, .74, light);

  if (beard) drawBeard(head, app, hair, skin);
  const mouth = (app.mouth === 'Small' ? 2 : app.mouth === 'Full' ? 4 : 3.25) * (stage === 'infant' ? .76 : 1);
  const lipY = young ? 46.8 : 46.7;
  const lips = mixColor(shadow, 0x813e4b, .31);
  if (app.mouth === 'Smile') {
    head.shape([[32,lipY-.55],[34.5,lipY+.05],[38.2,lipY+.05],[40.3,lipY-.7],[38.9,lipY+1.6],[35,lipY+2],[33.3,lipY+1.2]], lips);
    head.stroke([[34.8,lipY+.42],[38,lipY+.42]], mixColor(light, eyeWhite, .6), .6);
  } else {
    head.shape([[36-mouth,lipY],[34.9,lipY-.45],[35.7,lipY-.85],[37.1,lipY-.55],[36+mouth,lipY+.15],
      [37,lipY+(app.mouth === 'Full' ? 1.65 : .8)],[35.1,lipY+.95]], lips);
    if (app.mouth === 'Full') head.mark(35, lipY + .55, 2.5, .63, blush);
  }
}
