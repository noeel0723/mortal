import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readRgba } from './avatar-png.mjs';

const size = 1254;

const empty = () => [Infinity, Infinity, -1, -1];
function mark(box, x, y) {
  box[0] = Math.min(box[0], x);
  box[1] = Math.min(box[1], y);
  box[2] = Math.max(box[2], x);
  box[3] = Math.max(box[3], y);
}
export function bounds(pixels, width, height, threshold, include = () => true) {
  const box = empty();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (pixels[(y * width + x) * 4 + 3] >= threshold && include(x, y)) mark(box, x, y);
  }
  return box;
}
function components(pixels, threshold) {
  const seen = new Uint8Array(size * size);
  const queue = new Int32Array(seen.length);
  const areas = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || pixels[start * 4 + 3] < threshold) continue;
    seen[start] = 1;
    queue[0] = start;
    let total = 1;
    for (let i = 0; i < total; i++) {
      const x = queue[i] % size, y = Math.floor(queue[i] / size);
      for (let dy = Math.max(-1, -y); dy <= Math.min(1, size - 1 - y); dy++) {
        for (let dx = Math.max(-1, -x); dx <= Math.min(1, size - 1 - x); dx++) {
          const neighbor = (y + dy) * size + x + dx;
          if (seen[neighbor] || pixels[neighbor * 4 + 3] < threshold) continue;
          seen[neighbor] = 1;
          queue[total++] = neighbor;
        }
      }
    }
    areas.push(total);
  }
  return areas.sort((a, b) => b - a);
}
function addColor(histogram, pigment) {
  histogram.set(pigment, (histogram.get(pigment) ?? 0) + 1);
}
function commonColors(histogram) {
  return [...histogram].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([rgb]) => '#' + rgb.toString(16).padStart(6, '0')).join(', ');
}
export function inspect(root, file) {
  const url = new URL(file, root);
  const png = readFileSync(url);
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error('Invalid PNG signature or IHDR for ' + file);
  }
  const pixels = readRgba(url, size);
  const colors = new Map(), edge = new Map();
  let opaque = 0, partial = 0, hiddenRgb = 0, fringe = 0, adjacent = 0, flat = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const [r, g, b, a] = pixels.subarray(i, i + 4);
    const color = r << 16 | g << 8 | b;
    if (!a && color) hiddenRgb++;
    if (a === 255) opaque++;
    if (a > 0 && a < 255) partial++;
    if (a > 0 && g > r + 24 && b > r + 24) fringe++;
    if (a < 128) continue;
    addColor(colors, color);
    if (x + 1 < size && pixels[i + 7] >= 128) {
      adjacent++;
      if (r === pixels[i + 4] && g === pixels[i + 5] && b === pixels[i + 6]) flat++;
    }
    if ([i - 4, i + 4, i - size * 4, i + size * 4].some((near) => pixels[near + 3] < 128)) addColor(edge, color);
  }
  return { pixels, row: [
    '`' + file + '`', [1, 32, 128, 245].map((a) => bounds(pixels, size, size, a).join(',')).join(' / '),
    [opaque, partial, hiddenRgb, fringe].join(' / '), [1, 128].map((threshold) => {
      const parts = components(pixels, threshold);
      return parts.length + ' (' + parts.slice(0, 3).join(', ') + ')';
    }).join(' / '), commonColors(colors), commonColors(edge), Math.round(flat / adjacent * 100) + '%',
    createHash('sha256').update(png).digest('hex').slice(0, 12),
  ] };
}
export function shadeAt(pixels, [x, y]) {
  return Array.from(pixels.subarray((y * size + x) * 4, (y * size + x) * 4 + 3));
}
export function rowBounds(pixels, y, skin = false) {
  return bounds(pixels, size, size, 128, (x, row) => {
    if (row !== y) return false;
    if (!skin) return true;
    const i = (y * size + x) * 4;
    const [r, g, b] = pixels.subarray(i, i + 3);
    return r > 180 && g > 122 && r - g >= 20 && g - b >= 12;
  }).filter((_, index) => index % 2 === 0);
}
export function saveFitted(url, data, check) {
  if (existsSync(url)) {
    const bytes = readFileSync(url);
    if (typeof data === 'string' ? bytes.toString('utf8').replaceAll('\r\n', '\n') === data : bytes.equals(data)) return;
  }
  if (check) throw Error('Regenerate ' + url.pathname);
  writeFileSync(url, data);
}
export function fitLayer({ root, oldId, data, scale: [sx, sy], sourceAnchors, targetAnchors, stage, base, adjust }) {
  const { slot, choice, anchor, frame: [left, top, width, height], iris } = data;
  const paired = slot === 'eyes' || slot === 'eyebrows';
  const sourceCenter = sourceAnchors.chin[0];
  const keys = slot === 'eyes' ? ['leftEye', 'rightEye'] : slot === 'eyebrows' ? ['leftBrow', 'rightBrow'] : [anchor];
  const attachment = keys.map((key) => ({
    source: sourceAnchors[key], target: targetAnchors[key],
  }));
  const source = readRgba(new URL('layers/aligned/' + oldId + '.png', root), [width, height]);
  const output = new Uint8Array(size * size * 4);
  const windows = [];
  const runtime = empty();
  for (const [side, { source: [fromX, fromY], target: [toX, toY] }] of attachment.entries()) {
    const onSide = (x) => !paired || Number(x + left >= sourceCenter) === side;
    const [l, t, r, b] = bounds(source, width, height, 1, onSide);
    if (l > r) throw Error(oldId + ' has no source pixels for attachment ' + side);
    const irisBox = empty();
    const [il, it, ir, ib] = iris?.[side] ?? empty();
    for (let y = toY + Math.floor((t + top - fromY) * sy) - 1; y <= toY + Math.ceil((b + top - fromY) * sy) + 1; y++) {
      const srcY = fromY - top + Math.round((y - toY) / sy);
      if (srcY < t || srcY > b) continue;
      for (let x = toX + Math.floor((l + left - fromX) * sx) - 1; x <= toX + Math.ceil((r + left - fromX) * sx) + 1; x++) {
        const srcX = fromX - left + Math.round((x - toX) / sx);
        if (srcX < l || srcX > r || !onSide(srcX)) continue;
        if (iris && srcX >= il && srcX <= ir && srcY >= it && srcY <= ib) mark(irisBox, x, y);
        const sourceIndex = (srcY * width + srcX) * 4;
        if (!source[sourceIndex + 3]) continue;
        if (x < 0 || y < 0 || x >= size || y >= size || base[(y * size + x) * 4 + 3] < 128) {
          throw Error(oldId + ' fit spills outside the ' + stage + ' head at ' + [x, y]);
        }
        const targetIndex = (y * size + x) * 4;
        output.set(source.subarray(sourceIndex, sourceIndex + 4), targetIndex);
        adjust?.(output, targetIndex);
        mark(runtime, x, y);
      }
    }
    if (iris) {
      if (!Number.isFinite(irisBox[0])) throw Error('No iris samples for ' + oldId);
      windows.push(irisBox);
    }
  }
  const [x, y, right, bottom] = runtime;
  const w = right - x + 1, h = bottom - y + 1;
  const raster = new Uint8Array(w * h * 4);
  for (let row = 0; row < h; row++) {
    const start = ((row + y) * size + x) * 4;
    raster.set(output.subarray(start, start + w * 4), row * w * 4);
  }
  return { raster, metadata: { source: data.source, fittedFrom: 'layers/aligned/' + oldId + '.png',
    slot, choice, anchor, frame: [x, y, w, h], scale: [sx, sy], attachment, ...(iris && {
      iris: windows.map(([l, t, r, b]) => [l - x, t - y, r - x, b - y]),
    }) } };
}
