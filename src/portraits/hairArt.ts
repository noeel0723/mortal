import type { Appearance } from '../engine/appearance.ts';
import type { adultFemalePackStyles, adultMalePackStyles } from '../data/personalStyle.ts';
import type { Point } from './pixels.ts';
import { mixColor } from './pixels.ts';
import { inset, mirror } from './portraitSurface.ts';
import type { Shades, Surface } from './portraitSurface.ts';

type Style = { cap: readonly Point[]; part: Point; texture?: 'short' | 'straight' | 'waves' | 'braids'; back?: readonly Point[] };

type PackStyle = typeof adultMalePackStyles[number] | typeof adultFemalePackStyles[number];
type ProceduralStyle = Exclude<Appearance['hair'], PackStyle>;
const fallbackStyles: Record<PackStyle, ProceduralStyle> = {
  'French Crop': 'Crop', 'Two Block': 'Tousled', 'Taper Fade': 'Side Part',
  Curtains: 'Middle Part', 'Low Fade': 'Sweep', Mullet: 'Wavy Hair',
  'Short Wolf Cut': 'Wavy Hair', 'Braided Shaggy Bob': 'Braided Hair', 'Butterfly Bob': 'Bob', 'Two-Tone Long Layers': 'Long Layers',
};
const proceduralStyle = (hair: Appearance['hair']): ProceduralStyle =>
  Object.hasOwn(fallbackStyles, hair) ? fallbackStyles[hair as PackStyle] : hair as ProceduralStyle;

const hairStyles: Record<Exclude<ProceduralStyle, 'Bald'>, Style> = {
  Crop: { part: [38, 15], texture: 'short',
    cap: [[17,33],[17,23],[21,17],[28,12],[43,11],[50,15],[54,20],[56,27],[53,33],[51,27],[46,22],[41,21],[31,22],[24,24],[21,29],[21,34]] },
  Sweep: { part: [45, 13],
    cap: [[15,35],[16,22],[20,14],[27,10],[40,8],[51,12],[56,19],[57,29],[54,36],[51,30],[48,21],[45,18],[37,24],[29,28],[21,29],[24,24],[20,32]] },
  Tousled: { part: [38, 12],
    cap: [[17,37],[13,32],[16,30],[12,29],[16,24],[14,20],[19,17],[18,15],[24,13],[24,10],[29,10],[30,7],[35,8],[37,5],[43,7],[45,10],[51,10],[54,14],[58,17],[58,21],[61,24],[57,25],[60,29],[56,31],[56,37],[52,40],[52,30],[49,27],[48,30],[46,26],[44,19],[42,29],[40,35],[36,37],[37,32],[34,33],[35,28],[33,23],[31,28],[26,30],[27,25],[24,28],[21,39]] },
  Bob: { part: [35, 12], texture: 'straight',
    back: [[16,28],[22,18],[49,18],[56,26],[56,42],[57,50],[51,56],[44,57],[45,46],[27,46],[28,55],[22,57],[15,52],[14,44]],
    cap: [[13,46],[14,28],[16,20],[20,14],[26,10],[33,8],[42,9],[49,12],[54,18],[57,27],[58,44],[56,51],[52,55],[47,58],[49,49],[50,39],[50,29],[47,28],[45,28],[44,24],[43,29],[36,29],[34,27],[32,29],[27,28],[27,24],[25,28],[21,30],[21,40],[22,49],[25,57],[20,56],[16,52]] },
  Long: { part: [35, 11], texture: 'straight',
    back: [[15,25],[22,15],[49,16],[57,26],[58,44],[61,56],[60,67],[54,72],[46,69],[47,52],[24,50],[24,69],[14,73],[9,68],[13,58]],
    cap: [[12,47],[14,27],[17,19],[22,13],[29,9],[35,10],[43,9],[51,13],[56,20],[58,29],[57,44],[60,56],[58,63],[54,67],[53,54],[50,44],[51,33],[48,25],[43,20],[36,16],[30,22],[25,28],[21,32],[22,46],[20,60],[15,66],[12,61],[16,54]] },
  Tied: { part: [29, 16],
    back: [[45,14],[49,8],[55,6],[60,9],[63,16],[63,25],[59,34],[56,39],[54,30],[56,19],[51,19]],
    cap: [[17,32],[17,22],[21,16],[28,12],[38,10],[47,12],[53,18],[56,26],[53,33],[50,35],[49,29],[45,26],[39,25],[32,21],[26,25],[23,29],[20,36]] },
  'Buzz Cut': { part: [36, 15], texture: 'short',
    cap: [[17,31],[17,23],[20,17],[26,12],[33,10],[43,10],[50,13],[54,18],[56,24],[54,30],[52,25],[50,22],[43,18],[31,18],[24,21],[22,25],[21,31]] },
  'Side Part': { part: [42, 13],
    cap: [[16,38],[16,24],[20,16],[27,11],[35,8],[43,10],[51,13],[56,21],[57,31],[53,38],[51,32],[49,24],[45,19],[41,16],[36,21],[28,26],[22,29],[20,37]] },
  'Middle Part': { part: [36, 13], texture: 'straight',
    cap: [[14,44],[15,25],[18,18],[24,13],[30,10],[36,12],[42,10],[49,12],[55,18],[58,26],[58,38],[55,45],[50,48],[51,36],[48,28],[43,22],[39,17],[36,15],[32,18],[29,23],[24,29],[22,40],[22,47],[18,48]] },
  'Curly Hair': { part: [35, 12], texture: 'waves',
    cap: [[13,38],[12,33],[14,30],[10,26],[12,21],[16,20],[15,16],[20,11],[25,13],[28,7],[34,6],[39,9],[43,6],[48,10],[49,13],[54,12],[59,17],[58,21],[62,24],[61,29],[57,32],[59,37],[54,42],[51,39],[50,32],[52,28],[46,25],[41,29],[36,28],[34,23],[29,26],[29,29],[24,29],[22,26],[21,32],[18,40]] },
  'Wavy Hair': { part: [40, 13], texture: 'waves',
    back: [[17,25],[28,15],[48,18],[56,27],[56,43],[62,52],[60,61],[53,64],[48,57],[24,55],[19,65],[11,61],[14,51]],
    cap: [[12,42],[15,33],[12,28],[14,21],[18,16],[25,12],[29,12],[36,8],[45,9],[52,13],[58,20],[59,30],[56,36],[61,43],[60,49],[53,56],[50,55],[53,47],[51,41],[48,36],[49,28],[46,21],[42,17],[36,21],[32,27],[27,29],[21,33],[22,41],[25,45],[22,51],[16,56],[13,55],[16,47]] },
  Pompadour: { part: [48, 12],
    cap: [[17,37],[17,25],[22,19],[20,15],[23,9],[29,5],[36,4],[43,5],[50,8],[54,12],[55,20],[57,26],[54,34],[51,32],[50,23],[47,18],[41,20],[31,23],[24,24],[22,32],[20,36]] },
  'Long Layers': { part: [39, 13],
    back: [[14,25],[24,16],[49,16],[56,22],[57,42],[61,59],[64,66],[58,70],[49,68],[46,63],[23,63],[19,71],[11,69],[9,62],[13,53]],
    cap: [[12,53],[15,43],[14,28],[17,20],[22,13],[29,10],[38,8],[47,11],[53,15],[58,24],[57,35],[55,46],[59,54],[61,62],[54,66],[49,64],[52,56],[49,51],[47,45],[49,34],[47,26],[42,21],[39,18],[31,25],[25,29],[21,37],[22,45],[20,53],[19,62],[14,67],[11,61]] },
  'Braided Hair': { part: [36, 13], texture: 'braids',
    cap: [[17,35],[16,24],[20,17],[27,12],[34,10],[37,12],[43,10],[49,13],[53,17],[56,23],[55,33],[52,37],[50,31],[47,25],[40,20],[36,16],[32,20],[27,24],[23,29],[22,35],[19,38]] },
  Ponytail: { part: [31, 15],
    back: [[46,17],[53,11],[60,13],[66,19],[68,27],[66,37],[63,46],[63,57],[61,64],[56,65],[53,62],[55,48],[57,36],[58,27],[54,21],[51,23]],
    cap: [[16,38],[17,24],[20,17],[27,12],[36,10],[44,11],[51,14],[55,21],[56,28],[53,37],[50,35],[49,29],[45,23],[38,21],[32,23],[27,26],[22,29],[20,37]] },
  Bun: { part: [37, 16],
    back: [[39,14],[39,9],[43,4],[49,2],[54,3],[59,6],[61,12],[58,17],[51,20],[45,17]],
    cap: [[17,37],[16,25],[20,17],[27,12],[38,11],[46,12],[52,16],[55,22],[55,29],[51,37],[49,31],[46,25],[40,23],[35,22],[29,24],[24,27],[21,34]] },
  Shaved: { part: [36, 15], texture: 'short',
    cap: [[18,26],[20,19],[26,13],[34,11],[42,11],[49,15],[53,20],[54,25],[47,20],[41,18],[30,19],[25,22],[21,27]] },
};

function hairOutline(hair: Shades) { return mixColor(hair[0], 0x190d1c, .63); }

export function drawHairBehind(hair: Appearance['hair'], head: Surface, palette: Shades, hat: boolean, infant: boolean) {
  const style = proceduralStyle(hair);
  if (style === 'Bald' || infant || hat && style === 'Bun') return;
  const back = hairStyles[style].back;
  if (!back) return;
  const edge = hairOutline(palette);
  head.shape(back, edge);
  head.shape(inset(back, 36, 36, .97, .97), palette[0]);
  head.clip(back, () => {
    head.stroke([[22,21],[17,35],[18,48],[14,60],[15,69]], palette[1], 2.6);
    head.stroke([[51,17],[58,26],[57,37],[55,51],[58,66]], palette[1], 3.5);
    head.stroke([[56,18],[62,27],[61,39],[59,50],[60,56]], mixColor(palette[0], palette[1], .72), 1.3);
  });
}

export function drawFringe(hair: Appearance['hair'], head: Surface, palette: Shades, infant: boolean, hat: boolean, thinning: number) {
  const style = proceduralStyle(hair);
  if (style === 'Bald') return;
  const { cap, part: [px, py], texture } = hairStyles[style];
  const [shade, main, light] = palette;
  const edge = hairOutline(palette);
  if (infant) {
    const sweep = (px - 35) / 2;
    const high = texture === 'short' ? 13 : 10;
    const tuft: Point[] = [[24+sweep,17],[29+sweep,12],[36,high],[43,high+1],[48+sweep,15],[45+sweep,20],[40+sweep,17],[35,22],[34,16],[28+sweep,20]];
    head.shape(tuft, edge);
    head.shape(inset(tuft, 35, 16, .91, .78), main);
    head.stroke([[28+sweep,16],[34,13],[40,13]], light, 1.2);
    return;
  }
  const snug = (y: number) => hat && y < 21 ? y + (21 - y) * .52 : y;
  const outline = cap.map(([x, y]): Point => [x, snug(y)]);
  head.shape(outline, edge);
  head.shape(inset(outline, 36, 23, .956, .95), shade);
  head.clip(outline, () => {
    if (texture === 'short') {
      head.shape(inset(outline, 36, 23, .92, .88), style === 'Shaved' ? mixColor(shade, main, .68) : main);
      for (let x = 21; x < 53; x += 2) {
        const y = snug(15 + Math.abs(x - 36) * .25 + (x % 3));
        head.mark(x, y, 1, style === 'Shaved' ? .8 : 1.8, x % 5 === 0 ? light : shade);
        head.mark(x + 1, y + 3, .9, 1, shade);
      }
      return;
    }
    const partY = snug(py);
    const ends = [[17,38],[23,31],[30,33],[35,37],[42,36],[49,46],[54,54]] as const;
    for (const [i, [x, y]] of ends.entries()) {
      const curl = texture === 'straight' ? 0 : i % 2 ? -2 : 1.5;
      const shift = x < px ? -1 : 1;
      const root = px + (i - 3) * (texture === 'straight' ? 2.6 : 1.03);
      const elbow = x + (root - x) * .40 + curl;
      head.shape([[root,partY - 3 + (i % 2)], [elbow - 3.5,snug(16 + i % 3)], [x - 3.2,26 + i % 4],
        [x - .6,y + 1], [x + 1.45,29 + i % 3], [elbow + 2.9,snug(20 + i % 3)], [root + 3.4,partY - 1]], main);
      head.shape([[root + shift,partY], [elbow + shift,snug(17 + i % 3)], [x - 1.8,23 + i % 4],
        [x + .9,25 + i % 3], [elbow + 2.1,snug(19.5 + i % 3)], [root + shift * 2.2,partY + 1.1]], light);
      head.stroke([[elbow - 3,snug(17 + i % 3)],[x - 3.5,25 + i % 4],[x - 2,y - 4]], shade, 1.15);
    }
    head.stroke([[23,snug(14)],[30,snug(11)],[36,snug(10)],[43,snug(11)],[49,snug(14)]], mixColor(shade, main, .67), 1.35);
    if (texture === 'waves') {
      for (const [x, y] of [[16,23],[23,14],[31,11],[40,13],[49,17],[55,25]] as const) {
        head.stroke([[x - 1,snug(y + 2)],[x,snug(y)],[x + 2,snug(y - 1)],[x + 4,snug(y + 1)]], light);
      }
    }
    if (thinning) {
      head.stroke([[px - 4,partY + 1],[px,partY + 1.5],[px + 1,partY + 5]], mixColor(light, 0xb48572, .30), .8 + thinning * .35);
    }
  });
  if (texture === 'braids') {
    const braid: Point[] = [[17,30],[22,29],[24,37],[22,44],[23,52],[21,61],[18,65],[15,63],[17,56],[16,50],[17,42]];
    for (const flip of [false, true]) {
      const plot = (points: readonly Point[]) => flip ? mirror(points) : points;
      head.shape(plot(braid), edge);
      head.shape(plot(inset(braid, 20, 47, .78, .98)), shade);
      head.clip(plot(braid), () => {
        for (let y = 33; y <= 59; y += 5) {
          head.shape(plot([[17,y],[22,y+1],[23,y+4],[18,y+3]]), main);
          head.shape(plot([[18,y],[21.5,y+1],[20,y+2],[17,y+1]]), light);
        }
        head.shape(plot([[15,59],[23,59],[22,61],[15,61]]), 0x957262);
      });
    }
  }
}
