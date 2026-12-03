import type { AvatarLayer } from '../src/portraits/avatarScene';

const compositions = new Map<string, HTMLCanvasElement>();
const composing = new Map<string, Promise<HTMLCanvasElement>>();
const decoding = new Map<string, Promise<HTMLImageElement>>();
const maxEntries = 16;
const maxBytes = 16 * 1024 * 1024;
let cacheBytes = 0;
const canvasBytes = ({ width, height }: HTMLCanvasElement) => width * height * 4;

export function reportInvalidAvatarImage(source: string) {
  const controller = navigator.serviceWorker?.controller;
  if (!controller || source.startsWith('data:')) return;
  controller.postMessage({ type: 'invalid-avatar-image', source: new URL(source, document.baseURI).href });
}

export function uncachedAvatarSource(source: string) {
  if (source.startsWith('data:')) return undefined;
  const retry = new URL(source, document.baseURI);
  retry.searchParams.set('mortal-avatar-retry', '1');
  return retry.href;
}

async function decodeImage(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function decodeLayer(source: string) {
  const pending = decoding.get(source);
  if (pending) return pending;
  const result = decodeImage(source).catch((error: unknown) => {
    const retry = uncachedAvatarSource(source);
    if (!retry) throw error;
    return decodeImage(retry);
  }).catch((error: unknown) => {
    reportInvalidAvatarImage(source);
    throw error;
  }).finally(() => decoding.delete(source));
  decoding.set(source, result);
  return result;
}

async function drawHair(base: AvatarLayer<string>, passes: readonly AvatarLayer<string>[]) {
  const [original, ...patches] = await Promise.all([base, ...passes].map(({ source }) => decodeLayer(source)));
  const canvas = document.createElement('canvas');
  canvas.width = original!.naturalWidth;
  canvas.height = original!.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Cannot composite hair pigmentation.');
  ctx.drawImage(original!, 0, 0);
  // Source-atop preserves the original alpha, including near-opaque hair pixels.
  ctx.globalCompositeOperation = 'source-atop';
  const scaleX = canvas.width / base.frame.width;
  const scaleY = canvas.height / base.frame.height;
  for (const [index, { frame }] of passes.entries()) {
    const patch = patches[index]!;
    if (patch.naturalWidth !== Math.round(frame.width * scaleX) || patch.naturalHeight !== Math.round(frame.height * scaleY)) {
      throw Error('Hair pigment PNG does not match its registered frame.');
    }
    ctx.drawImage(patch, Math.round((frame.x - base.frame.x) * scaleX), Math.round((frame.y - base.frame.y) * scaleY));
  }
  return canvas;
}

export function composeHairCanvas(base: AvatarLayer<string>, passes: readonly AvatarLayer<string>[]) {
  // Clipping is applied to each painted instance by CSS, outside this raster.
  const key = JSON.stringify([base, ...passes].map(({ id, source, frame, pigment }) => [id, source, frame, pigment]));
  const cached = compositions.get(key);
  if (cached) {
    compositions.delete(key);
    compositions.set(key, cached);
    return Promise.resolve(cached);
  }
  const pending = composing.get(key);
  if (pending) return pending;
  const result = drawHair(base, passes).then((canvas) => {
    const bytes = canvasBytes(canvas);
    if (bytes <= maxBytes) {
      while (compositions.size >= maxEntries || cacheBytes + bytes > maxBytes) {
        const oldest = compositions.keys().next().value!;
        cacheBytes -= canvasBytes(compositions.get(oldest)!);
        compositions.delete(oldest);
      }
      compositions.set(key, canvas);
      cacheBytes += bytes;
    }
    return canvas;
  }).finally(() => composing.delete(key));
  composing.set(key, result);
  return result;
}
