import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

function paeth(left, up, corner) {
  const estimate = left + up - corner;
  const a = Math.abs(estimate - left);
  const b = Math.abs(estimate - up);
  const c = Math.abs(estimate - corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

export function readRgba(path, size) {
  const png = readFileSync(path);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const [expectedWidth, expectedHeight] = typeof size === 'number' ? [size, size] : size;
  if (width !== expectedWidth || height !== expectedHeight || png[24] !== 8 || png[25] !== 6 || png[28] !== 0) {
    throw Error(`Expected a ${expectedWidth} × ${expectedHeight} non-interlaced 8-bit RGBA PNG at ${path.pathname}`);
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

export function encodeRgba(width, height, pixels, filtered = false) {
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    const start = row * (stride + 1);
    if (!filtered) {
      scanlines.set(pixels.subarray(row * stride, (row + 1) * stride), start + 1);
      continue;
    }
    scanlines[start] = 4;
    for (let x = 0; x < stride; x++) {
      const index = row * stride + x;
      const left = x >= 4 ? pixels[index - 4] : 0;
      const up = row > 0 ? pixels[index - stride] : 0;
      const corner = x >= 4 && row > 0 ? pixels[index - stride - 4] : 0;
      scanlines[start + 1 + x] = pixels[index] - paeth(left, up, corner);
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([integer(width), integer(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(scanlines, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
