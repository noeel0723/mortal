import type { AvatarPoint, AvatarTemplateId } from '../src/portraits/avatarManifest';
import type { AvatarFrame } from '../src/portraits/avatarScene';
import { baseToCanvasPoint, templateNeckSeamSpecs } from '../src/portraits/outfitNecklineConfig';
import type { FrontCollarBrushStroke } from '../src/portraits/outfitNecklineConfig';
import type { OutfitFitConfig } from '../src/portraits/outfitFitConfig';

const CANVAS_SIZE = 1254;

const imageCache = new Map<string, Promise<HTMLImageElement>>();
const headPixelsCache = new Map<string, Promise<{ width: number; height: number; data: Uint8ClampedArray }>>();

export function loadCachedImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imageCache.delete(url);
      reject(err);
    };
    img.src = url;
  });
  imageCache.set(url, promise);
  return promise;
}

function loadHeadPixels(url: string): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const existing = headPixelsCache.get(url);
  if (existing) return existing;
  const promise = loadCachedImage(url).then((img) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || CANVAS_SIZE;
    canvas.height = img.naturalHeight || CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return { width: canvas.width, height: canvas.height, data };
  }).catch((err) => {
    headPixelsCache.delete(url);
    throw err;
  });
  headPixelsCache.set(url, promise);
  return promise;
}

export type DynamicNeckExtensionParams = {
  offsetX: number;
  offsetY: number;
  width: number;
  depth: number;
  taper: number;
};

/**
 * Non-destructively synthesizes an age/gender-specific, skin-palette-matched Neck Extension
 * directly from the active template's loaded base head PNG (exact skin tone, shading, 5px outline, pixel density).
 */
export async function renderDynamicNeckExtension(
  headUrl: string,
  templateId: AvatarTemplateId,
  params: DynamicNeckExtensionParams,
): Promise<{ dataUrl: string; frame: AvatarFrame } | null> {
  const head = await loadHeadPixels(headUrl);
  const spec = templateNeckSeamSpecs[templateId];
  const seamY = Math.min(head.height - 2, Math.max(12, spec.seamY));

  const rowExtent = (y: number): [number, number] | null => {
    if (y < 0 || y >= head.height) return null;
    let l = -1;
    let r = -1;
    for (let x = 0; x < head.width; x++) {
      if (head.data[(y * head.width + x) * 4 + 3]! >= 32) {
        if (l === -1) l = x;
        r = x;
      }
    }
    return l !== -1 ? [l, r] : null;
  };

  // Find clean seam row near spec.seamY
  let resolvedSeamY = seamY;
  let seamSpan = rowExtent(resolvedSeamY);
  while (!seamSpan && resolvedSeamY > 400) {
    resolvedSeamY -= 2;
    seamSpan = rowExtent(resolvedSeamY);
  }
  if (!seamSpan) return null;

  const [seamL, seamR] = seamSpan;
  const seamW = seamR - seamL + 1;
  const seamCenter = (seamL + seamR) / 2;

  const depth = Math.max(12, Math.round(params.depth));
  const overlapTop = 18;
  const startY = Math.max(0, Math.round(resolvedSeamY - overlapTop + params.offsetY));
  const endY = Math.min(CANVAS_SIZE - 1, Math.round(resolvedSeamY + depth + params.offsetY));
  if (endY <= startY + 2) return null;

  const scaledHalf = (seamW * params.width) / 2;
  const maxFlare = Math.max(0, params.taper);
  const minX = Math.max(0, Math.floor(seamCenter + params.offsetX - scaledHalf - maxFlare - 6));
  const maxX = Math.min(CANVAS_SIZE - 1, Math.ceil(seamCenter + params.offsetX + scaledHalf + maxFlare + 6));
  const boxW = maxX - minX + 1;
  const boxH = endY - startY + 1;
  if (boxW <= 2 || boxH <= 2) return null;

  const canvas = document.createElement('canvas');
  canvas.width = boxW;
  canvas.height = boxH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(boxW, boxH);
  const out = imgData.data;

  const effectiveSeamY = resolvedSeamY + params.offsetY;
  const centerX = seamCenter + params.offsetX;

  for (let y = startY; y <= endY; y++) {
    const dy = y - effectiveSeamY;
    let dstL: number;
    let dstR: number;
    if (dy <= 0) {
      // Smoothly blend from base head's natural width above seam to requested width at seam
      const blendTop = Math.min(1, Math.max(0, (dy + overlapTop) / overlapTop));
      const baseRowY = Math.min(head.height - 1, Math.max(0, Math.round(resolvedSeamY + dy)));
      const baseSpan = rowExtent(baseRowY) ?? seamSpan;
      const baseHalf = (baseSpan[1] - baseSpan[0] + 1) / 2;
      const targetHalf = baseHalf * (1 - blendTop) + scaledHalf * blendTop;
      dstL = Math.round(centerX - targetHalf);
      dstR = Math.round(centerX + targetHalf);
    } else {
      const t = Math.min(1, dy / depth);
      // Natural trapezius/sternum flare controlled by neckTaper
      const flare = params.taper * Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2));
      const bottomRound = t > 0.82 ? Math.pow((t - 0.82) / 0.18, 2) * (scaledHalf * 0.24) : 0;
      const half = Math.max(8, scaledHalf + flare - bottomRound);
      dstL = Math.round(centerX - half);
      dstR = Math.round(centerX + half);
    }
    if (dstR <= dstL + 4) continue;
    const dstW = dstR - dstL;
    const depthShade = dy > 0 ? 1 - 0.045 * Math.min(1, dy / depth) : 1;
    const bottomFade = y > endY - 4 ? (endY - y + 1) / 5 : 1;
    const srcRowY = dy <= 0
      ? Math.min(head.height - 1, Math.max(0, Math.round(resolvedSeamY + dy)))
      : resolvedSeamY;
    const srcSpan = dy <= 0 ? (rowExtent(srcRowY) ?? seamSpan) : seamSpan;
    const [srcL, srcR] = srcSpan;
    const srcW = Math.max(1, srcR - srcL + 1);

    for (let x = dstL; x <= dstR; x++) {
      const ox = x - minX;
      const oy = y - startY;
      if (ox < 0 || ox >= boxW || oy < 0 || oy >= boxH) continue;
      // Preserve 5px outer border pixels verbatim so dark outline weight matches base head pixel density!
      const distL = x - dstL;
      const distR = dstR - x;
      let srcX: number;
      if (distL < 5) {
        srcX = Math.min(srcR, srcL + distL);
      } else if (distR < 5) {
        srcX = Math.max(srcL, srcR - distR);
      } else {
        const u = (x - (dstL + 5)) / Math.max(1, dstW - 10);
        srcX = Math.round((srcL + 5) + u * Math.max(1, (srcW - 1) - 10));
      }
      if (srcX < 0 || srcX >= head.width) continue;
      const si = (srcRowY * head.width + srcX) * 4;
      const a = head.data[si + 3]!;
      if (a < 8) continue;
      const di = (oy * boxW + ox) * 4;
      out[di] = Math.round(head.data[si]! * depthShade);
      out[di + 1] = Math.round(head.data[si + 1]! * depthShade);
      out[di + 2] = Math.round(head.data[si + 2]! * depthShade);
      out[di + 3] = Math.round(a * bottomFade);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    frame: { x: minX, y: startY, width: boxW, height: boxH },
  };
}

/**
 * Composites original garment pixels (outfitFile + optional collarFile) at their exact fitted frames
 * masked strictly by the user's Front Collar Mask (polygon + brush/eraser strokes).
 * Zero redraw, zero color change, nearest-neighbor sampling!
 */
export async function renderFrontCollarMaskedLayer(options: {
  outfitUrl: string;
  outfitFrame: AvatarFrame;
  collarUrl?: string;
  collarFrame?: AvatarFrame;
  polygonBase: readonly AvatarPoint[];
  strokesBase: readonly FrontCollarBrushStroke[];
  fit: OutfitFitConfig;
  includeOverlay: boolean;
  overlayOpacity: number;
}): Promise<{ dataUrl: string; overlayUrl?: string } | null> {
  const {
    outfitUrl,
    outfitFrame,
    collarUrl,
    collarFrame,
    polygonBase,
    strokesBase,
    fit,
    includeOverlay,
    overlayOpacity,
  } = options;

  if (polygonBase.length < 3 && strokesBase.length === 0) return null;

  const [outfitImg, collarImg] = await Promise.all([
    loadCachedImage(outfitUrl),
    collarUrl ? loadCachedImage(collarUrl) : Promise.resolve(null),
  ]);

  // 1. Build crisp binary mask on 1254 × 1254 canvas
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = CANVAS_SIZE;
  maskCanvas.height = CANVAS_SIZE;
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return null;
  mctx.imageSmoothingEnabled = false;

  if (polygonBase.length >= 3) {
    mctx.fillStyle = '#ffffff';
    mctx.beginPath();
    const first = baseToCanvasPoint(polygonBase[0]!, fit);
    mctx.moveTo(first[0], first[1]);
    for (let i = 1; i < polygonBase.length; i++) {
      const pt = baseToCanvasPoint(polygonBase[i]!, fit);
      mctx.lineTo(pt[0], pt[1]);
    }
    mctx.closePath();
    mctx.fill();
  }

  const avgScale = (Math.abs(fit.scaleX) + Math.abs(fit.scaleY)) / 2 || 1;
  for (const stroke of strokesBase) {
    if (stroke.points.length === 0) continue;
    const radius = Math.max(2, stroke.size * avgScale);
    mctx.save();
    mctx.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over';
    mctx.strokeStyle = '#ffffff';
    mctx.fillStyle = '#ffffff';
    mctx.lineWidth = radius * 2;
    mctx.lineCap = 'round';
    mctx.lineJoin = 'round';
    if (stroke.points.length === 1) {
      const pt = baseToCanvasPoint(stroke.points[0]!, fit);
      mctx.beginPath();
      mctx.arc(pt[0], pt[1], radius, 0, Math.PI * 2);
      mctx.fill();
    } else {
      mctx.beginPath();
      const first = baseToCanvasPoint(stroke.points[0]!, fit);
      mctx.moveTo(first[0], first[1]);
      for (let i = 1; i < stroke.points.length; i++) {
        const pt = baseToCanvasPoint(stroke.points[i]!, fit);
        mctx.lineTo(pt[0], pt[1]);
      }
      mctx.stroke();
    }
    mctx.restore();
  }

  // 2. Composite original intact garment pixels masked by maskCanvas
  const outCanvas = document.createElement('canvas');
  outCanvas.width = CANVAS_SIZE;
  outCanvas.height = CANVAS_SIZE;
  const octx = outCanvas.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(outfitImg, outfitFrame.x, outfitFrame.y, outfitFrame.width, outfitFrame.height);
  if (collarImg && collarFrame) {
    octx.drawImage(collarImg, collarFrame.x, collarFrame.y, collarFrame.width, collarFrame.height);
  }
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(maskCanvas, 0, 0);

  let overlayUrl: string | undefined;
  if (includeOverlay) {
    const ovCanvas = document.createElement('canvas');
    ovCanvas.width = CANVAS_SIZE;
    ovCanvas.height = CANVAS_SIZE;
    const ovCtx = ovCanvas.getContext('2d');
    if (ovCtx) {
      ovCtx.drawImage(maskCanvas, 0, 0);
      ovCtx.globalCompositeOperation = 'source-in';
      ovCtx.fillStyle = `rgba(234, 88, 12, ${Math.min(0.85, Math.max(0.08, overlayOpacity))})`;
      ovCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      overlayUrl = ovCanvas.toDataURL('image/png');
    }
  }

  return { dataUrl: outCanvas.toDataURL('image/png'), overlayUrl };
}

/**
 * Highlights enclosed transparent pixels inside the neckline/collar region of the composed avatar
 * so any gap between neck, head, upper body, and outfit is immediately visible.
 */
export async function renderTransparentGapOverlay(options: {
  layers: readonly { url: string; frame: AvatarFrame; slot: string; clipPolygon?: readonly AvatarPoint[]; chinKeepY?: number }[];
  chinY: number;
  collarY: number;
}): Promise<{ dataUrl: string; gapPixelCount: number } | null> {
  const scale = 0.5; // Fast 627 × 627 nearest-neighbor scan
  const size = Math.round(CANVAS_SIZE * scale);
  const comp = document.createElement('canvas');
  comp.width = size;
  comp.height = size;
  const cctx = comp.getContext('2d');
  if (!cctx) return null;
  cctx.imageSmoothingEnabled = false;

  const cloth = document.createElement('canvas');
  cloth.width = size;
  cloth.height = size;
  const gctx = cloth.getContext('2d');
  if (!gctx) return null;
  gctx.imageSmoothingEnabled = false;

  const loaded = await Promise.all(
    options.layers.map(async (layer) => {
      try {
        const img = await loadCachedImage(layer.url);
        return { layer, img };
      } catch {
        return null;
      }
    }),
  );

  for (const item of loaded) {
    if (!item) continue;
    const { layer, img } = item;
    const drawTo = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      if (layer.clipPolygon && layer.clipPolygon.length >= 3) {
        ctx.beginPath();
        if (layer.chinKeepY !== undefined) {
          ctx.rect(0, 0, size, layer.chinKeepY * scale);
        }
        const first = layer.clipPolygon[0]!;
        ctx.moveTo(first[0] * scale, first[1] * scale);
        for (let i = 1; i < layer.clipPolygon.length; i++) {
          const pt = layer.clipPolygon[i]!;
          ctx.lineTo(pt[0] * scale, pt[1] * scale);
        }
        ctx.closePath();
        ctx.clip();
      }
      ctx.drawImage(
        img,
        layer.frame.x * scale,
        layer.frame.y * scale,
        layer.frame.width * scale,
        layer.frame.height * scale,
      );
      ctx.restore();
    };
    drawTo(cctx);
    if (layer.slot === 'outfit' || layer.slot === 'collar') {
      drawTo(gctx);
    }
  }

  const compData = cctx.getImageData(0, 0, size, size).data;
  const clothData = gctx.getImageData(0, 0, size, size).data;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const octx = out.getContext('2d');
  if (!octx) return null;
  const outImg = octx.createImageData(size, size);
  const dst = outImg.data;

  const minY = Math.max(0, Math.floor((options.chinY + 12) * scale));
  const minXBound = Math.floor(200 * scale);
  const maxXBound = Math.ceil((CANVAS_SIZE - 200) * scale);
  let gapCount = 0;

  for (let y = minY; y < size - 2; y++) {
    let clothL = -1;
    let clothR = -1;
    for (let x = minXBound; x < maxXBound; x++) {
      if (clothData[(y * size + x) * 4 + 3]! >= 128) {
        if (clothL === -1) clothL = x;
        clothR = x;
      }
    }
    if (clothL === -1 || clothR - clothL < 30) continue;

    for (let x = clothL + 2; x <= clothR - 2; x++) {
      const idx = (y * size + x) * 4;
      if (compData[idx + 3]! >= 64) continue;
      // Check cloth exists below this pixel (enclosed neckline gap)
      let hasBelow = false;
      for (let by = y + 3; by < size; by += 4) {
        if (clothData[(by * size + x) * 4 + 3]! >= 128) { hasBelow = true; break; }
      }
      if (!hasBelow) continue;
      dst[idx] = 244;
      dst[idx + 1] = 63;
      dst[idx + 2] = 94;
      dst[idx + 3] = 220;
      gapCount += 4;
    }
  }

  octx.putImageData(outImg, 0, 0);
  return { dataUrl: out.toDataURL('image/png'), gapPixelCount: gapCount };
}
