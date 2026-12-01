import { encodeRgba } from './avatar-png.mjs';

export const alpha = (pixels, width, x, y) => pixels[(y * width + x) * 4 + 3];

export function bounds(pixels, [width, height], minimum = 1) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha(pixels, width, x, y) < minimum) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < left) throw Error('Empty garment pass.');
  return [left, top, right - left + 1, bottom - top + 1];
}

export function opaqueRow(pixels, width, y, accepts = (_, index) => pixels[index + 3] >= 128) {
  const xs = Array.from({ length: width }, (_, x) => x).filter((x) => accepts(x, (y * width + x) * 4));
  return xs.length ? [xs[0], xs.at(-1)] : [];
}

function fabricMask(source, [width, height], centerX, seedY) {
  const mask = new Uint8Array(width * height);
  const queue = new Int32Array(mask.length);
  const initial = seedY * width + centerX;
  if (!(source[initial * 4 + 3] >= 128)) throw Error('The garment seed must be on solid center fabric.');
  mask[initial] = 1;
  queue[0] = initial;
  let end = 1;
  for (let cursor = 0; cursor < end; cursor++) {
    const i = queue[cursor];
    const x = i % width, y = Math.floor(i / width);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        const next = ny * width + nx;
        if (mask[next] || source[next * 4 + 3] < 128) continue;
        mask[next] = 1;
        queue[end++] = next;
      }
    }
  }
  // Keep the original stepped edge and close fringe around connected fabric.
  for (let i = 0; i < end; i++) {
    const x = queue[i] % width, y = Math.floor(queue[i] / width);
    for (let row = Math.max(0, y - 2); row <= Math.min(height - 1, y + 2); row++) {
      for (let col = Math.max(0, x - 2); col <= Math.min(width - 1, x + 2); col++) {
        const next = row * width + col;
        if (source[next * 4 + 3]) mask[next] = 1;
      }
    }
  }
  return mask;
}

function interpolate(points, value) {
  const next = points.findIndex(([input]) => input >= value);
  const i = next < 0 ? points.length - 1 : Math.max(next, 1);
  const [a, start] = points[i - 1], [b, end] = points[i];
  return start + (end - start) * (value - a) / (b - a);
}

export function prepare(source, sourceSize, head, target, fit) {
  const [width, height] = target.size;
  const centerX = target.anchors.neck[0];
  const [fadeStart, fadeEnd] = fit.shoulderFade ?? [966, 1045];
  const inverseRows = fit.rows.map(([input, output]) => [output, input]);
  const edge = fit.rows.at(-1)[0];
  // A reference portrait can have a transparent margin below the intact hem.
  const mask = fabricMask(source, sourceSize, fit.sourceCenter, fit.sourceSeedY ?? edge - 1);
  const body = new Uint8Array(width * height * 4);
  const collar = new Uint8Array(body.length);
  for (let x = 0; x < width; x++) {
    const shift = x + .5 - centerX;
    const sx = Math.floor(fit.sourceCenter + shift / fit.scaleX);
    if (sx < 0 || sx >= sourceSize[0]) continue;
    const lift = Math.max(0, interpolate(fit.shoulderLift, Math.abs(shift)));
    for (let y = 0; y < height; y++) {
      const sy = Math.floor(interpolate(inverseRows, y + .5 + lift * Math.max(0, Math.min(1, (fadeEnd - y - .5) / (fadeEnd - fadeStart)))));
      if (sy < 0 || sy >= edge) continue;
      const pixel = sy * sourceSize[0] + sx;
      if (!mask[pixel]) continue;
      const i = (y * width + x) * 4;
      // Only pixels with actual head artwork underneath paint over the neck.
      (head[i + 3] ? collar : body).set(source.subarray(pixel * 4, pixel * 4 + 4), i);
    }
  }
  return { outfit: body, collar };
}

export function crop(pixels, canvasWidth, [left, top, width, height]) {
  const cropped = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y + top) * canvasWidth + left) * 4;
    cropped.set(pixels.subarray(start, start + width * 4), y * width * 4);
  }
  return encodeRgba(width, height, cropped, true);
}

export function neckOpening(center, width, rim, cloth, startY = 885) {
  // Preserve the head and the connected skin opening. The flared lower neck
  // is cropped only where a raised rim separates it from that opening.
  const edges = [[0, 0], [width, 0]];
  const left = [], right = [];
  let previous = [0, width];
  for (let y = startY; y < rim; y++) {
    let x1 = center;
    let x2 = center;
    while (x1 > 0 && cloth(x1, y) < 128) x1--;
    while (x2 < width - 1 && cloth(x2, y) < 128) x2++;
    if (x2 === width - 1) x2 = width;
    if (x1 !== previous[0]) left.push([previous[0], y], [x1, y]);
    if (x2 !== previous[1]) right.push([previous[1], y], [x2, y]);
    previous = [x1, x2];
  }
  return [...edges, ...right, [previous[1], rim], [previous[0], rim], ...left.reverse()];
}
