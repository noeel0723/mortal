import type { Appearance } from '../engine/appearance.ts';
import type { adultMalePackStyles, expandedHairStyles } from '../data/personalStyle.ts';
import type { Point } from './pixels.ts';
import { mixColor } from './pixels.ts';
import { inset, mirror } from './portraitSurface.ts';
import type { Shades, Surface } from './portraitSurface.ts';

type Style = {
  cap: readonly Point[];
  part: Point;
  texture?: 'short' | 'straight' | 'waves';
  back?: readonly Point[];
  braids?: 'pair' | 'side';
  streaks?: readonly (readonly Point[])[];
};

type PackStyle = typeof adultMalePackStyles[number] | typeof expandedHairStyles[number];
type ProceduralStyle = Exclude<Appearance['hair'], PackStyle>;
// Pack and stage-specific IDs use their closest procedural approximations when a PNG cannot be rendered.
const fallbackStyles: Record<PackStyle, ProceduralStyle> = {
  'French Crop': 'Crop', 'Two Block': 'Tousled', 'Taper Fade': 'Side Part',
  Curtains: 'Middle Part', 'Low Fade': 'Sweep', Mullet: 'Wavy Hair',
  'Baby Messy Fringe': 'Tousled', 'Baby Spiky': 'Crop', 'Baby Textured Crop': 'Crop',
  'Baby Classic Bob': 'Bob', 'Baby Double Buns': 'Bun', 'Baby Side-Swept Pixie': 'Sweep',
  'Messy Fringe': 'Tousled', Spiky: 'Crop', 'Textured Crop': 'Crop',
  'Classic Bob': 'Bob', 'Double Buns': 'Bun', 'Side-Swept Pixie': 'Sweep',
  'Medium Shaggy Wolf Cut': 'Short Wolf Cut', 'Messy Wavy Curtains': 'Middle Part', 'Voluminous Curly Fringe': 'Curly Hair',
  'Long Feathered Wolf Cut': 'Long Layers', 'Long Side-Swept Waves': 'Wavy Hair', 'Medium Hush Cut': 'Long Layers',
  'Short Ponytail Bangs': 'Ponytail', 'Tousled Shaggy Bob': 'Bob',
  'Fluffy Layered Bob': 'Bob', 'Messy Hairpin Bob': 'Bob', 'Feathered Scene Layers': 'Long Layers',
  'Two-Tone Wolf Bob': 'Bob', 'Two-Tone Half-Up Ponytail': 'Ponytail',
  'Diffuse Thinning': 'Crop', 'Horseshoe Balding': 'Shaved', 'Receding Textured Crop': 'Crop',
  'Mature Swept Back': 'Side Part', 'Mature Short Crop': 'Crop',
  'Layered Shoulder Waves': 'Long Layers', 'Soft Wavy Lob': 'Wavy Hair', 'Wispy Rounded Bob': 'Bob',
  'Classic Swept Bouffant': 'Sweep', 'Sleek Side Bob': 'Bob',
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
  'Braided Hair': { part: [36, 13], braids: 'pair',
    cap: [[17,35],[16,24],[20,17],[27,12],[34,10],[37,12],[43,10],[49,13],[53,17],[56,23],[55,33],[52,37],[50,31],[47,25],[40,20],[36,16],[32,20],[27,24],[23,29],[22,35],[19,38]] },
  Ponytail: { part: [31, 15],
    back: [[46,17],[53,11],[60,13],[66,19],[68,27],[66,37],[63,46],[63,57],[61,64],[56,65],[53,62],[55,48],[57,36],[58,27],[54,21],[51,23]],
    cap: [[16,38],[17,24],[20,17],[27,12],[36,10],[44,11],[51,14],[55,21],[56,28],[53,37],[50,35],[49,29],[45,23],[38,21],[32,23],[27,26],[22,29],[20,37]] },
  Bun: { part: [37, 16],
    back: [[39,14],[39,9],[43,4],[49,2],[54,3],[59,6],[61,12],[58,17],[51,20],[45,17]],
    cap: [[17,37],[16,25],[20,17],[27,12],[38,11],[46,12],[52,16],[55,22],[55,29],[51,37],[49,31],[46,25],[40,23],[35,22],[29,24],[24,27],[21,34]] },
  Shaved: { part: [36, 15], texture: 'short',
    cap: [[18,26],[20,19],[26,13],[34,11],[42,11],[49,15],[53,20],[54,25],[47,20],[41,18],[30,19],[25,22],[21,27]] },
  'Short Wolf Cut': { part: [36, 11], texture: 'waves',
    back: [[16,24],[24,17],[48,16],[56,25],[55,39],[60,47],[55,51],[59,53],[51,56],[46,52],[25,52],[21,56],[15,54],[17,51],[12,50],[16,42]],
    cap: [[15,38],[15,26],[18,17],[24,11],[32,8],[36,10],[41,8],[48,10],[54,15],[57,23],[57,35],[55,38],[58,45],[60,49],[55,48],[56,53],[51,51],[49,53],[50,46],[50,36],[46,30],[41,26],[36,18],[32,24],[28,28],[22,33],[22,41],[25,50],[23,53],[19,51],[17,53],[16,49],[12,49],[15,43]] },
  'Braided Shaggy Bob': { part: [34, 14], braids: 'side',
    back: [[14,28],[22,18],[50,17],[58,27],[58,45],[62,54],[57,54],[58,58],[50,59],[46,54],[25,54],[22,59],[15,57],[10,59],[14,51]],
    cap: [[13,42],[14,25],[19,16],[26,10],[34,8],[44,8],[51,12],[56,18],[58,27],[58,42],[58,48],[61,52],[56,51],[59,56],[54,54],[51,58],[47,56],[50,48],[51,38],[48,32],[44,31],[41,26],[40,35],[37,32],[36,26],[32,21],[28,22],[24,27],[22,33],[21,44],[23,53],[25,56],[21,57],[17,55],[13,58],[15,53],[11,53],[14,48]] },
  'Butterfly Bob': { part: [38, 12], texture: 'straight',
    back: [[15,26],[23,16],[48,16],[57,25],[58,41],[57,49],[62,53],[59,56],[51,58],[45,53],[28,53],[22,58],[13,55],[11,52],[16,50]],
    cap: [[13,39],[14,23],[18,16],[24,11],[31,8],[38,10],[43,8],[50,11],[56,16],[59,24],[59,41],[56,46],[52,52],[54,54],[60,53],[57,58],[51,60],[46,58],[45,54],[48,49],[51,42],[51,35],[47,32],[42,29],[39,24],[36,28],[34,31],[34,28],[27,32],[22,36],[21,43],[24,49],[27,54],[26,58],[22,60],[16,58],[12,54],[18,55],[20,52],[16,47]] },
  'Two-Tone Long Layers': { part: [35, 12], texture: 'straight',
    back: [[15,27],[22,17],[49,17],[57,23],[58,42],[57,54],[61,64],[64,70],[65,74],[55,74],[46,68],[47,56],[24,56],[24,68],[18,74],[10,74],[11,68],[14,59],[13,47]],
    cap: [[14,36],[14,23],[18,16],[24,11],[32,8],[39,9],[46,8],[52,11],[58,18],[59,26],[59,39],[57,50],[56,57],[58,65],[61,72],[65,74],[56,74],[50,71],[46,66],[49,62],[50,55],[50,45],[51,37],[47,30],[42,25],[39,22],[39,34],[36,38],[36,29],[34,23],[31,20],[27,23],[23,30],[21,38],[22,48],[23,56],[21,62],[19,67],[22,72],[25,74],[17,74],[13,70],[12,64],[14,58],[13,48],[12,42]],
    streaks: [
      [[31,17],[27,19],[22,24],[19,30],[17,37],[17,44],[18,51],[18,57],[17,62]],
      [[39,16],[45,19],[50,24],[54,32],[54,41],[53,49],[52,57],[52,62]],
    ] },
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
  const { cap, part: [px, py], texture, braids, streaks } = hairStyles[style];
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
    for (const streak of streaks ?? []) {
      const points = streak.map(([x, y]): Point => [x, snug(y)]);
      head.stroke(points, mixColor(main, light, .82), 4.1);
      head.stroke(points, mixColor(light, 0xffe6c9, .35), 1.55);
    }
    if (thinning) {
      head.stroke([[px - 4,partY + 1],[px,partY + 1.5],[px + 1,partY + 5]], mixColor(light, 0xb48572, .30), .8 + thinning * .35);
    }
  });
  if (braids) {
    const braid: Point[] = [[17,30],[22,29],[24,37],[22,44],[23,52],[21,61],[18,65],[15,63],[17,56],[16,50],[17,42]];
    for (const flip of braids === 'side' ? [false] : [false, true]) {
      const plot = (points: readonly Point[]) => braids === 'side' ?
        points.map(([x, y]): Point => [x + 10 - (y - 30) * .37, snug(14 + (y - 30) * .71)]) : flip ? mirror(points) : points;
      head.shape(plot(braid), edge);
      head.shape(plot(inset(braid, 20, 47, .78, .98)), shade);
      head.clip(plot(braid), () => {
        for (let y = 33; y <= 59; y += 5) {
          head.shape(plot([[17,y],[22,y+1],[23,y+4],[18,y+3]]), main);
          head.shape(plot([[18,y],[21.5,y+1],[20,y+2],[17,y+1]]), light);
        }
        if (braids === 'pair') head.shape(plot([[15,59],[23,59],[22,61],[15,61]]), 0x957262);
      });
    }
  }
}
