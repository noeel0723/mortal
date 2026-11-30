import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const output = new URL('layers/aligned/', root);
const canvas = 1254;
const head = readRgba(new URL('references/male_adult_base.png', root), canvas);

// Paired earrings each have a separate placement, using the viewer's left and right.
const layouts = {
  jewelry_male_amber_ear_clips: { folder: 'jewelry', shifts: [[0, 0], [0, 0]] },
  jewelry_male_kite_ear_clips: { folder: 'jewelry', shifts: [[0, 0], [0, 0]] },
  jewelry_male_moon_pendant: { folder: 'jewelry', shifts: [[0, 4]], necklace: true },
  jewelry_male_woven_cord: { folder: 'jewelry', shifts: [[0, 2]], necklace: true },
  tattoo_male_fern_sprig: { folder: 'tattoos', shifts: [[-10, 3]], skin: true },
  tattoo_male_tiny_comet: { folder: 'tattoos', shifts: [[0, 0]], skin: true },
  tattoo_male_harbor_waves: { folder: 'tattoos', shifts: [[0, 0]], skin: true },
  piercing_male_silver_stud: { folder: 'piercings', shifts: [[0, 0]] },
  piercing_male_copper_ring: { folder: 'piercings', shifts: [[0, 4]] },
  piercing_male_blue_gem: { folder: 'piercings', shifts: [[-3, 4]] },
  makeup_male_natural: { folder: 'makeup', shifts: [[0, 0]], skin: true, blush: true },
};

function prepare(id, { folder, shifts, skin, blush, necklace }) {
  const source = readRgba(new URL(`layers/${folder}/${id}.png`, root), canvas);
  const placed = new Uint8Array(source.length);
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let sy = 0; sy < canvas; sy++) {
    for (let sx = 0; sx < canvas; sx++) {
      const index = (sy * canvas + sx) * 4;
      if (!source[index + 3]) continue;
      const [dx, dy] = shifts[shifts.length === 2 && sx > 626 ? 1 : 0];
      const x = sx + dx, y = sy + dy;
      if (x < 0 || x >= canvas || y < 0 || y >= canvas) continue;
      const target = (y * canvas + x) * 4;
      const opacity = Math.round(source[index + 3] * (skin ? head[target + 3] / 255 : 1) * (blush ? .70 : 1));
      if (!opacity) continue;
      const [red, green, blue] = source.subarray(index, index + 3);
      if (blush) {
        const neutral = .30 * red + .59 * green + .11 * blue;
        placed.set([red, green, blue].map((value) => Math.round(.86 * value + .14 * neutral)), target);
      } else placed.set(source.subarray(index, index + 3), target);
      placed[target + 3] = opacity;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw Error(`Empty artwork ${id}`);
  const width = right - left + 1, height = bottom - top + 1;
  const cropped = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const index = ((row + top) * canvas + left) * 4;
    cropped.set(placed.subarray(index, index + width * 4), row * width * 4);
  }
  writeFileSync(new URL(`${id}.png`, output), encodeRgba(width, height, cropped, true));
  if (necklace) {
    // The tucked pass may only be painted over the head. The front collar
    // then covers it, while the shirt's body still sits behind the head.
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const skinAlpha = head[((y + top) * canvas + x + left) * 4 + 3];
        const alpha = Math.round(cropped[index + 3] * skinAlpha / 255);
        if (alpha) cropped[index + 3] = alpha;
        else cropped.fill(0, index, index + 4);
      }
    }
    writeFileSync(new URL(`${id}_tucked.png`, output), encodeRgba(width, height, cropped, true));
  }
  return [id, [left, top, width, height]];
}

mkdirSync(output, { recursive: true });
const frames = Object.entries(layouts).map(([id, layout]) => prepare(id, layout));
writeFileSync(new URL('../src/portraits/maleBodyArtFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-male-body-art.mjs. Values are x, y, width, height.\n' +
  'export const maleBodyArtFrames = {\n' + frames.map(([id, frame]) => `  ${id}: [${frame.join(', ')}],\n`).join('') + '} as const;\n');
console.log(Object.fromEntries(frames));
