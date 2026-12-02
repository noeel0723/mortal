import { mkdirSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { bounds, inspect, rowBounds, saveFitted } from './lib/facial-fitting.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const output = new URL('diagnostics/mature/', root);
const check = process.argv.includes('--check');
if (!check) mkdirSync(output, { recursive: true });

const size = 1254;
// Clockwise windows around visible, warm crease pigment. Coordinates are on the source raster.
const studies = {
  male: {
    pupilWindows: [[522, 599, 549, 633], [731, 599, 757, 633]],
    shadow: { green: 200, regions: {
      forehead: { offset: [-8, 10], windows: [[[708, 462], [745, 462], [745, 513], [708, 513]]] },
      'under-eye': { offset: [-8, 10], windows: [
        [[468, 650], [511, 655], [551, 650], [553, 669], [468, 679]],
        [[718, 650], [755, 655], [790, 650], [788, 673], [718, 675]],
      ] },
      nasolabial: { offset: [-8, 5], windows: [
        [[564, 733], [580, 735], [557, 769], [551, 802], [536, 802], [538, 768]],
        [[681, 733], [697, 733], [721, 768], [725, 801], [709, 802], [704, 771]],
      ] },
    } },
  },
  female: {
    pupilWindows: [[476, 575, 501, 606], [714, 575, 738, 606]],
    shadow: { green: 195, regions: {
      forehead: { offset: [17, 24], windows: [[[564, 534], [650, 534], [650, 567], [564, 567]]] },
      'under-eye': { offset: [18, 27], windows: [
        [[444, 641], [484, 652], [520, 646], [521, 666], [442, 676]],
        [[694, 645], [732, 653], [768, 645], [770, 667], [695, 675]],
      ] },
      nasolabial: { offset: [16, 22], windows: [
        [[543, 712], [558, 713], [538, 744], [528, 789], [516, 789], [515, 743]],
        [[655, 712], [671, 712], [699, 742], [706, 789], [692, 791], [682, 749]],
      ] },
    } },
  },
};

function inside(x, y, vertices) {
  let contained = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [ax, ay] = vertices[j], [bx, by] = vertices[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) contained = !contained;
  }
  return contained;
}

function pupilCore(pixels, [left, top, right, bottom]) {
  let count = 0, xTotal = 0, yTotal = 0;
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const [red, green, blue] = pixels.subarray((y * size + x) * 4, (y * size + x) * 4 + 3);
    if (red >= 38 || green >= 30 || blue >= 25) continue;
    count++;
    xTotal += x;
    yTotal += y;
  }
  if (!count) throw Error('No pupil core within ' + [left, top, right, bottom]);
  return [Math.round(xTotal / count), Math.round(yTotal / count)];
}

function extract(pixels, base, { offset: [dx, dy], windows }, neutralGreen) {
  const mask = new Uint8Array(size * size * 4);
  for (const vertices of windows) {
    const xs = vertices.map(([x]) => x), ys = vertices.map(([, y]) => y);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      if (!inside(x + 0.5, y + 0.5, vertices)) continue;
      const source = (y * size + x) * 4;
      const [r, g, b, a] = pixels.subarray(source, source + 4);
      // Never copy the skin plate. Convert only warm relative shadow strength to a tintable alpha mask.
      if (a < 245 || r < 208 || r - g < 32 || g - b < 20 || g - b > 54 || neutralGreen - g < 15) continue;
      const target = ((y + dy) * size + x + dx) * 4;
      if (base[target + 3] < 245) throw Error('Mask is off the Adult face at ' + [x + dx, y + dy]);
      mask[target + 3] = Math.min(120, Math.round((neutralGreen - g - 10) * 3.6 * a / 255));
    }
  }
  return mask;
}

for (const [sex, { pupilWindows, shadow }] of Object.entries(studies)) {
  const { pixels, row } = inspect(root, 'references/' + sex + '_mature_reference.png');
  const base = readRgba(new URL('references/' + sex + '_adult_base.png', root), size);
  console.log(row.join(' | '));
  console.log('Dark pupil cores:', JSON.stringify(pupilWindows.map((window) => pupilCore(pixels, window))));
  for (const y of [500, 650, 700, 750, 775, 800, 825, 875, 925, 950, 985, 1010, 1100, 1150]) {
    console.log(y, 'Adult base warm span', rowBounds(base, y, true), 'Mature warm span', rowBounds(pixels, y, true),
      'Mature silhouette', rowBounds(pixels, y));
  }
  for (const [region, definition] of Object.entries(shadow.regions)) {
    const mask = extract(pixels, base, definition, shadow.green);
    const box = bounds(mask, size, size, 1);
    if (!Number.isFinite(box[0])) throw Error('Empty mask for ' + sex + ' ' + region);
    const count = mask.reduce((sum, value) => sum + Number(value > 0), 0);
    console.log(sex, region, 'pixels', count, 'bounds', box, 'translation', definition.offset);
    saveFitted(new URL(sex + '_' + region + '.png', output), encodeRgba(size, size, mask, true), check);
  }
}
