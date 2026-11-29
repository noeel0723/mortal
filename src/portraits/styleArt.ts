import { styleItems } from '../data/personalStyle.ts';
import type { newHairstyles, StyleItem } from '../data/personalStyle.ts';
import type { Appearance } from '../engine/appearance.ts';
import type { Point } from './pixels.ts';

type Shape = (points: readonly Point[], color: number) => void;
type Mark = (x: number, y: number, width: number, height: number, color: number) => void;
type Shade = readonly [number, number, number];
type Hair = typeof newHairstyles[number];
const caps: Record<Hair, readonly Point[]> = {
  'Buzz Cut': [[19,32],[18,24],[22,17],[30,12],[43,12],[52,17],[55,24],[53,30],[51,24],[46,20],[29,20],[23,24],[22,31]],
  'Side Part': [[16,42],[16,22],[22,14],[33,7],[45,10],[54,19],[56,35],[51,35],[48,24],[45,18],[38,21],[32,27],[23,30],[20,41]],
  'Middle Part': [[14,44],[15,23],[22,14],[31,11],[37,13],[43,10],[52,15],[57,25],[58,42],[52,45],[49,29],[45,19],[38,15],[34,17],[31,24],[25,30],[22,44]],
  'Curly Hair': [[14,43],[13,35],[15,31],[10,27],[13,21],[16,20],[16,14],[22,11],[25,13],[29,7],[35,6],[39,10],[44,8],[49,12],[49,15],[55,13],[59,17],[58,21],[62,25],[59,31],[60,36],[54,43],[50,34],[52,28],[45,25],[39,28],[32,24],[27,28],[21,26],[21,38]],
  'Wavy Hair': [[14,46],[16,36],[12,28],[15,19],[22,14],[29,13],[34,8],[44,9],[54,15],[58,23],[57,33],[61,41],[56,50],[51,49],[53,39],[49,31],[51,24],[43,18],[35,23],[29,30],[23,32],[25,40],[20,50]],
  Pompadour: [[16,40],[16,23],[20,16],[21,10],[29,5],[39,4],[49,8],[54,14],[55,27],[53,35],[50,30],[48,21],[41,22],[27,25],[22,31],[20,41]],
  'Long Layers': [[12,52],[15,46],[14,24],[18,16],[28,10],[43,9],[52,15],[58,25],[56,43],[61,54],[60,63],[53,62],[47,51],[48,33],[45,25],[40,19],[35,24],[29,24],[25,32],[24,50],[19,62],[10,60]],
  'Braided Hair': [[17,34],[17,23],[22,15],[29,12],[43,11],[51,16],[56,24],[54,35],[50,34],[48,24],[39,19],[28,23],[23,28],[22,36]],
  Ponytail: [[17,40],[16,25],[19,18],[28,13],[40,11],[49,13],[55,20],[56,32],[53,37],[49,27],[46,21],[39,20],[27,26],[22,35],[21,42]],
  Bun: [[17,39],[16,24],[22,16],[30,13],[37,11],[47,13],[54,19],[55,29],[53,36],[49,32],[46,24],[39,22],[34,24],[26,27],[22,37]],
  Bald: [],
  Shaved: [[21,26],[23,19],[31,14],[42,14],[50,18],[53,24],[48,20],[42,17],[32,17],[26,20]],
};
export const expandedHair = (style: Appearance['hair']) => Object.hasOwn(caps, style);
export function drawHairBack(hair: Appearance['hair'], head: Shape, main: number, shadow: number) {
  if (hair === 'Ponytail') head([[48,20],[55,14],[63,15],[69,23],[68,35],[63,50],[65,57],[60,61],[54,56],[56,43],[59,29],[56,24]], main);
  if (hair === 'Bun') head([[41,15],[41,8],[45,4],[52,3],[58,6],[60,11],[57,17],[51,19]], shadow);
  if (hair === 'Long Layers') head([[14,24],[27,13],[48,15],[57,24],[58,45],[62,59],[62,67],[50,66],[45,61],[23,64],[13,67],[9,62]], shadow);
}
export function drawExpandedHair(hair: Appearance['hair'], head: Shape, mark: Mark, colors: Shade, outline: number, infant: boolean) {
  const cap = caps[hair as Hair];
  if (!cap?.length) return;
  const [dark, mid, light] = colors;
  if (infant) {
    const index = Object.keys(caps).indexOf(hair);
    const offset = index % 5 - 2;
    head([[26+offset,18],[34,10+index%4],[42,12],[49+offset,17],[44,22],[36,17],[28+offset,22]], dark);
    mark(31+offset, 15, 3 + index%4, 1, light);
    return;
  }
  head(cap, outline);
  head(cap.map(([x,y]) => [36+(x-36)*.91, 25+(y-25)*.88]), dark);
  if (hair === 'Shaved' || hair === 'Buzz Cut') {
    for (const x of [24,28,32,36,40,44,48]) mark(x, x % 8 ? 19 : 17, 1, 2, mid);
    return;
  }
  head([[18,24],[24,17],[33,13],[42,12],[35,16],[27,20],[21,26]], mid);
  head([[24,18],[31,14],[39,13],[34,16],[28,18]], light);
  mark(47,18,4,2,mid);
  if (hair === 'Curly Hair' || hair === 'Wavy Hair') for (const [x,y] of [[15,25],[24,16],[40,13],[49,19],[54,29]]) mark(x!,y!,3,2,light);
  if (hair === 'Braided Hair') {
    for (const x of [17,48]) {
      head([[x,29],[x+6,30],[x+7,48],[x+5,62],[x+1,61],[x-1,47]], outline);
      for (let y=31; y<59; y+=5) {
        mark(x,y,4,2,mid); mark(x+2,y+2,4,2,dark); mark(x+1,y+1,2,1,light);
      }
      mark(x,59,5,2,light);
    }
  }
}
export const itemPalette = (id: StyleItem) => styleItems[id].palette;

export function drawOutfit(id: StyleItem, body: Shape) {
  const [, , trim] = itemPalette(id);
  switch (id) {
    case 'canvas-crew': body([[25,56],[36,60],[48,56],[45,62],[36,65],[27,61]],trim); break;
    case 'harbor-suit': body([[34,59],[39,59],[41,68],[37,73],[34,69],[36,62]],trim); break;
    case 'track-zip': body([[35,59],[38,59],[38,74],[35,74]],trim); break;
    case 'night-pass': body([[15,63],[22,61],[27,64],[23,67],[15,67]],trim); break;
    case 'shop-coat': body([[47,63],[57,64],[57,68],[49,69]],trim); break;
    case 'festival-wrap': body([[23,57],[46,67],[58,68],[46,73],[18,62]],trim); break;
    case 'velvet-collar': body([[25,56],[31,60],[35,68],[29,65],[22,60]],trim); body([[48,56],[41,60],[38,69],[45,65]],trim); break;
  }
}

export function drawFaceStyle(app: Appearance, mark: Mark, head: Shape, hair: Shade, shade: number, adult: boolean) {
  const beard = app.beard;
  if (adult && beard && beard !== 'Clean Shaven') {
    const [dark, mid] = hair;
    if (beard === 'Light Stubble' || beard === 'Heavy Stubble') {
      for (const [x,y] of [[25,45],[28,48],[30,50],[33,51],[37,51],[41,50],[45,47],[48,44]]) mark(x!,y!,1,1,beard === 'Light Stubble' ? shade : mid);
      if (beard === 'Heavy Stubble') for (const x of [27,31,35,39,43,47]) mark(x,47,1,1,mid);
    }
    if (beard === 'Mustache') head([[29,45],[34,42],[38,43],[43,42],[46,45],[42,46],[37,44],[32,46]],dark);
    if (beard === 'Goatee') head([[33,48],[40,47],[42,51],[38,55],[34,54]],dark);
    if (beard === 'Short Beard' || beard === 'Full Beard') {
      const edge = beard === 'Full Beard' ? 59 : 55;
      head([[21,39],[25,44],[28,48],[34,50],[41,49],[46,45],[50,40],[51,45],[47,51],[42,edge-2],[37,edge],[30,edge-3],[25,51]],dark);
      mark(32,51,6,1,mid);
    }
  }
  if (app.freckles === 'Freckles') for (const [x,y] of [[25,39],[28,40],[30,39],[32,41],[40,41],[43,40],[46,39],[47,41]]) mark(x!,y!,1,1,shade);
  if (app.makeup) {
    mark(25,40,4,2,0xc67888); mark(44,40,4,2,0xc67888);
    mark(26,31,5,1,0xb981ab); mark(43,31,5,1,0xb981ab);
  }
}

export function drawStyleAccessories(app: Appearance, head: Shape, mark: Mark) {
  const { hat, glasses, ear, neck } = app.wear ?? {};
  if (hat) {
    const [shade,main,trim] = itemPalette(hat);
    head(hat === 'rain-crown' ? [[15,23],[17,12],[25,7],[46,7],[55,13],[59,22],[44,25],[25,25]] :
      [[20,21],[25,11],[32,7],[43,7],[50,12],[54,22]],main);
    head(hat === 'rain-crown' ? [[25,21],[52,19],[64,24],[59,28],[44,26],[24,26]] :
      [[12,23],[25,19],[49,19],[64,24],[61,28],[37,26],[16,28]],shade);
    mark(27,18,20,2,trim);
  }
  if (glasses) {
    const [rim,lens,detail] = itemPalette(glasses);
    for (const x of [20,39]) {
      head([[x,31],[x+2,28],[x+13,28],[x+16,31],[x+14,37],[x+4,38],[x,35]],rim);
      if (glasses === 'dusk-frames') head([[x+2,31],[x+13,30],[x+13,35],[x+4,36]],lens);
      else {
        mark(x+2,29,11,1,detail); mark(x+3,37,10,1,lens);
        mark(x+2,31,1,4,detail); mark(x+13,30,1,6,lens);
      }
      mark(x+4,31,5,1,detail);
    }
    mark(35,32,5,1,rim);
  }
  if (app.tattoo === 'sprig') {
    mark(32,51,1,5,0x397368); mark(30,51,2,1,0x397368); mark(32,53,3,1,0x397368);
  } else if (app.tattoo === 'comet') {
    mark(38,50,3,2,0x4d4c7f); mark(36,52,2,1,0x4d4c7f);
  } else if (app.tattoo === 'waves') {
    mark(31,54,3,1,0x345777); mark(34,53,3,1,0x345777); mark(37,54,3,1,0x345777);
  }
  if (ear) {
    const [rim,main,trim] = itemPalette(ear);
    for (const x of [17,53]) {
      mark(x,41,3,4,rim); mark(x+1,42,2,ear === 'seed-earclips' ? 3 : 2,main); mark(x+1,41,1,1,trim);
    }
  }
  if (app.piercing === 'stud') { mark(53,40,3,3,0x9ca9c5); mark(54,40,1,1,0xf8fbfe); }
  if (app.piercing === 'ring') { mark(53,40,1,4,0xc88948); mark(54,43,2,1,0xffd28c); mark(56,41,1,2,0x895947); }
  if (app.piercing === 'gem') { mark(53,36,3,3,0x2e6c94); mark(54,36,1,1,0xaafff3); }
  if (neck) {
    const [shade,main,trim] = itemPalette(neck);
    head([[28,54],[36,59],[45,54],[43,58],[36,61],[30,58]],shade);
    mark(35,59,3,3,main); mark(35,59,1,1,trim);
  }
}
