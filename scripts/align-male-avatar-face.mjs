import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const size = 1254;
const features = [
  {
    file: 'eyes/eyes_male_almond_amber.png', name: 'eyes_male_almond_amber.png', parts: [
      { crop: [395, 624, 592, 732], from: [508, 672], to: [526, 618] },
      { crop: [662, 624, 858, 732], from: [745, 672], to: [737, 618] },
    ],
  },
  {
    file: 'eyebrows/eyebrows_male_classic.png', name: 'eyebrows_male_classic.png', parts: [
      { crop: [425, 617, 590, 664], from: [508, 641], to: [516, 560] },
      { crop: [663, 617, 830, 664], from: [745, 641], to: [736, 560] },
    ],
  },
  {
    file: 'noses/nose_male_button.png', name: 'nose_male_button.png', parts: [
      { crop: [599, 669, 652, 713], from: [627, 692], to: [626, 730] },
    ],
  },
  {
    file: 'mouths/mouth_male_natural.png', name: 'mouth_male_natural.png', parts: [
      { crop: [569, 747, 684, 778], from: [627, 762], to: [626, 793] },
    ],
  },
];

function paeth(left, up, corner) {
  const estimate = left + up - corner;
  const a = Math.abs(estimate - left);
  const b = Math.abs(estimate - up);
  const c = Math.abs(estimate - corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

function readRgba(path) {
  const png = readFileSync(path);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width !== size || height !== size || png[24] !== 8 || png[25] !== 6 || png[28] !== 0) {
    throw Error(`Expected a ${size} × ${size} non-interlaced 8-bit RGBA PNG at ${path.pathname}`);
  }
  const chunks = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    if (png.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const scanlines = inflateSync(Buffer.concat(chunks));
  const pixels = new Uint8Array(width * height * 4);
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    const filter = scanlines[row];
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= 4 ? pixels[index - 4] : 0;
      const up = y > 0 ? pixels[index - stride] : 0;
      const corner = x >= 4 && y > 0 ? pixels[index - stride - 4] : 0;
      const previous = filter === 4 ? paeth(left, up, corner) : filter === 3 ? (left + up) >> 1 : filter === 2 ? up : filter === 1 ? left : 0;
      pixels[index] = scanlines[row + x + 1] + previous;
    }
  }
  return pixels;
}

function integer(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}

function chunk(type, data) {
  const bytes = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([integer(data.length), bytes, integer(crc32(bytes))]);
}

function encodeRgba(width, height, pixels) {
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    scanlines.set(pixels.subarray(row * stride, (row + 1) * stride), row * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([integer(width), integer(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(scanlines, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

function connectedFeature(pixels, [left, top, right, bottom]) {
  const mask = new Set();
  let seed;
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const position = y * size + x;
    const alpha = pixels[position * 4 + 3];
    // The cutouts contain saturated matte-colored specks at alpha 1.
    if (alpha > 1) mask.add(position);
    if (seed === undefined && alpha >= 240) seed = position;
  }
  if (seed === undefined) throw Error('No visible feature in crop');
  const connected = [seed];
  mask.delete(seed);
  for (let index = 0; index < connected.length; index++) {
    const pixel = connected[index];
    for (const offset of [-size - 1, -size, -size + 1, -1, 1, size - 1, size, size + 1]) {
      const neighbor = pixel + offset;
      if (mask.delete(neighbor)) connected.push(neighbor);
    }
  }
  for (const pixel of mask) {
    if (pixels[pixel * 4 + 3] >= 128) throw Error('The crop contains a detached visible feature');
  }
  return connected;
}

mkdirSync(output, { recursive: true });
for (const { file, name, parts } of features) {
  const source = readRgba(new URL(file, root));
  const points = [];
  let left = size, top = size, right = -1, bottom = -1;
  for (const { crop, from, to } of parts) {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    for (const index of connectedFeature(source, crop)) {
      const x = index % size + dx;
      const y = Math.floor(index / size) + dy;
      points.push({ x, y, index });
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const pixels = new Uint8Array(width * height * 4);
  for (const { x, y, index } of points) {
    const target = ((y - top) * width + x - left) * 4;
    if (pixels[target + 3]) throw Error(`Overlapping feature pieces for ${name}`);
    pixels.set(source.subarray(index * 4, index * 4 + 4), target);
  }
  writeFileSync(new URL(name, output), encodeRgba(width, height, pixels));
  const [anchorX, anchorY] = parts[0].to;
  let sourcePixels = 0;
  for (let index = 3; index < source.length; index += 4) if (source[index]) sourcePixels++;
  console.log(JSON.stringify({
    name, frame: [left, top, width, height], pivot: [anchorX - left, anchorY - top],
    retained: points.length, removed: sourcePixels - points.length,
  }));
}
