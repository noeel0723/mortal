import { writeFileSync } from 'node:fs';
import { readRgba } from './lib/avatar-png.mjs';
import { canvas, crop, head, layersRoot, offset } from './lib/female-outfit-png.mjs';

const base = head();
const center = 627;
// X scales around the center. Vertical landmarks [source, destination] keep
// collar, artwork and torso framing adjustable independently where necessary.
const fits = {
  basic_blouse: { width: .99, rows: [[942, 944], [1253, 1253]], front: 943 },
  basic_halfzip: { width: 1, rows: [[942, 939], [1253, 1253]], front: 939 },
  basic_hanni: { width: .69, rows: [[520, 937], [640, 982], [1020, 1229], [1059, 1253]], front: 942, matte: true },
  basic_tanktop: { width: 1, rows: [[963, 978], [1090, 1098], [1253, 1253]] },
  wardrobe_bape_hoodie: { width: .98, rows: [[942, 935], [1253, 1253]], front: 947 },
  wardrobe_dress: { width: 1, rows: [[956, 977], [1090, 1097], [1253, 1253]] },
  wardrobe_formal: { width: 1, rows: [[942, 939], [1253, 1253]], front: 942 },
  wardrobe_halter_black: { width: [[.80, 943], [.85, 997], [.87, 1120], [.96, 1200], [.96, 1253]],
    rows: [[326, 943], [510, 987], [745, 1066], [979, 1143], [1245, 1258]], matte: true },
  wardrobe_hoodie: { width: .87, rows: [[473, 915], [611, 992], [793, 1100], [1045, 1259]], front: 960, matte: true },
  wardrobe_newjeans: { width: .98, rows: [[942, 946], [1253, 1253]], front: 945 },
  wardrobe_off_shoulder: { width: 1.10, rows: [[1060, 1050], [1253, 1253]] },
  wardrobe_shirt_tee: { width: 1, rows: [[942, 945], [1253, 1253]], front: 942 },
  wardrobe_sports_bra: { width: 1.02, rows: [[960, 977], [1100, 1107], [1253, 1253]] },
};

function fitValue(rows, target) {
  const i = rows.findIndex(([, y]) => y >= target);
  if (i === 0) return rows[0][0];
  const [a, y0] = rows[i - 1];
  const [b, y1] = rows[i];
  return a + (b - a) * (target - y0) / (y1 - y0);
}

const frames = {};
for (const [art, { width, rows, front, matte }] of Object.entries(fits)) {
  const id = `outfit_female_${art}`;
  const original = readRgba(new URL(`outfits/${id}.png`, layersRoot), canvas);
  const body = new Uint8Array(original.length);
  const collar = new Uint8Array(original.length);
  for (let y = rows[0][1]; y < canvas; y++) {
    const sy = Math.round(fitValue(rows, y));
    const scale = typeof width === 'number' ? width : fitValue(width, y);
    for (let x = 0; x < canvas; x++) {
      const sx = Math.round(center + (x - center) / scale);
      if (sx < 0 || sx >= canvas) continue;
      const sample = offset(sx, sy);
      if (original[sample + 3] < (matte ? 52 : 1)) continue;
      const target = offset(x, y);
      // Only fabric that could cover the approved lower neck needs the front
      // pass. The high parts of bulky collars stay behind the jaw.
      const cover = front && y >= front && base[target + 3] >= 12;
      (cover ? collar : body).set(original.subarray(sample, sample + 4), target);
    }
  }
  const bodyFrame = crop(id, body);
  const collarFrame = front ? crop(`collar_female_${art}`, collar) : undefined;
  frames[art] = { body: bodyFrame, ...(collarFrame && { collar: collarFrame }) };
}
writeFileSync(new URL('../src/portraits/femaleWardrobeFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-female-wardrobe.mjs. Frames are x, y, width, height.\n' +
  'export const femaleWardrobeFrames = {\n' + Object.entries(frames).map(([id, frame]) => `  ${id}: ${JSON.stringify(frame)},\n`).join('') +
  '} as const;\n');
console.log(`Prepared ${Object.keys(frames).length} female garments.`);
