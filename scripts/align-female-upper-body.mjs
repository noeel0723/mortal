import { writeFileSync } from 'node:fs';
import { readRgba } from './lib/avatar-png.mjs';
import { canvas, crop, head, layersRoot, offset } from './lib/female-outfit-png.mjs';

const source = readRgba(new URL('body/body_female_adult_upper.png', layersRoot), canvas);
const base = head();
const skin = new Uint8Array(source.length);
const join = 930;
const shift = 30;

function extent(pixels, y) {
  let left = 0, right = canvas - 1;
  while (left < right && pixels[offset(left, y) + 3] < 24) left++;
  while (right > left && pixels[offset(right, y) + 3] < 24) right--;
  return [left, right];
}

// Fit the upper shoulder opening beneath the approved neck. Carry one seam
// row's skin/outline shading along the emerging silhouette as the body starts.
// Body midtone (250, 189, 157) -> (246, 194, 160), with restrained correction in shadows.
const [neckLeft, neckRight] = extent(base, join - 1);
for (let y = join; y < canvas; y++) {
  const sy = y - shift;
  const [left, right] = extent(source, sy);
  const blend = Math.min(1, (y - join) / 38);
  // Bring the lower sides into the bust framing while carrying the authored
  // arm outlines. A hard aperture would leave an unoutlined, diagonal edge.
  const lowerInset = 116 * (Math.max(0, y - 1055) / 198) ** 2;
  const fitLeft = Math.round(neckLeft * (1 - blend) + left * blend + lowerInset);
  const fitRight = Math.round(neckRight * (1 - blend) + right * blend - lowerInset);
  for (let x = fitLeft; x <= fitRight; x++) {
    const u = (x - fitLeft) / (fitRight - fitLeft);
    const from = offset(Math.round(left + u * (right - left)), sy);
    const previous = offset(Math.round(neckLeft + u * (neckRight - neckLeft)), join - 1);
    const to = offset(x, y);
    const shading = Math.min(1, Math.max(0, (source[from] - 85) / 160));
    for (let c = 0; c < 3; c++) {
      const corrected = source[from + c] + [-4, 5, 3][c] * shading;
      skin[to + c] = Math.round(base[previous + c] * (1 - blend) + corrected * blend);
    }
    skin[to + 3] = Math.round(base[previous + 3] * (1 - blend) + source[from + 3] * blend);
  }
}

const frame = crop('body_female_adult_upper', skin);
writeFileSync(new URL('../src/portraits/femaleUpperBodyFrame.ts', import.meta.url),
  '// Regenerate with node scripts/align-female-upper-body.mjs. Frame is x, y, width, height.\n' +
  `export const femaleUpperBodyFrame = [${frame.join(', ')}] as const;\nexport const femaleNeckJoin = ${join};\n`);
console.log('Female upper body frame and neck join:', frame, join);
