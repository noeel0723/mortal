import { useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useAvatarLayerReadiness } from '../src/components/avatarLayerReadiness';
import { avatarClipPath, avatarFramePercent, avatarShapeClipPath } from '../src/portraits/avatarScene';
import type { AvatarLayer, AvatarScene } from '../src/portraits/avatarScene';
import type { AvatarTemplateId } from '../src/portraits/avatarManifest';

type LayerCallbacks = { onLoad?: (id: string) => void; onError?: (id: string) => void };

async function decodeLayer(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function PigmentedHair({ base, passes, style, onLoad, onError }: LayerCallbacks & {
  base: AvatarLayer<string>; passes: AvatarLayer<string>[]; style: CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let active = true;
    delete target.dataset.pigmentReady;
    const layers = [base, ...passes];
    void Promise.all(layers.map(({ source }) => decodeLayer(source))).then(([original, ...patches]) => {
      if (!active || !original) return;
      target.width = original.naturalWidth;
      target.height = original.naturalHeight;
      const ctx = target.getContext('2d');
      if (!ctx) throw Error('Cannot composite hair pigmentation.');
      ctx.drawImage(original, 0, 0);
      // Source-atop retains the destination alpha even on the near-opaque Adult hair rasters.
      ctx.globalCompositeOperation = 'source-atop';
      const scaleX = target.width / base.frame.width;
      const scaleY = target.height / base.frame.height;
      for (const [index, { frame }] of passes.entries()) {
        const patch = patches[index]!;
        if (patch.naturalWidth !== Math.round(frame.width * scaleX) || patch.naturalHeight !== Math.round(frame.height * scaleY)) {
          throw Error('Hair pigment PNG does not match its registered frame.');
        }
        ctx.drawImage(patch, Math.round((frame.x - base.frame.x) * scaleX), Math.round((frame.y - base.frame.y) * scaleY));
      }
      target.dataset.pigmentReady = 'true';
      for (const layer of layers) onLoad?.(layer.id);
    }).catch(() => {
      if (active) onError?.(base.id);
    });
    return () => { active = false; };
  }, [base, passes, onLoad, onError]);
  return <canvas ref={canvas} data-avatar-slot={base.slot} data-gray-levels={[...new Set(passes.map(({ pigment }) => pigment!.level))].join(',')}
    data-elder-pigment={passes.some(({ pigment }) => pigment?.elder) || undefined}
    style={style} aria-hidden="true" />;
}

export function AvatarPngLayers({ scene, onLoad, onError }: LayerCallbacks & { scene: AvatarScene<string> }) {
  const pigments = useMemo(() => {
    const groups = new Map<string, AvatarLayer<string>[]>();
    for (const layer of scene.layers) {
      if (!layer.pigment) continue;
      const parent = layer.pigment.parent;
      const group = groups.get(parent);
      if (group) group.push(layer);
      else groups.set(parent, [layer]);
    }
    return groups;
  }, [scene.layers]);
  return scene.layers.map((layer) => {
    const { id, slot, source, frame, clips, clipShape, pigment } = layer;
    if (pigment) return null;
    const style = { position: 'absolute', ...avatarFramePercent(frame, scene.template),
      clipPath: clipShape ? avatarShapeClipPath(frame, clipShape) : avatarClipPath(frame, clips),
      imageRendering: 'pixelated', maxWidth: 'none' } satisfies CSSProperties;
    const passes = pigments.get(id);
    if (passes) return <PigmentedHair key={id} base={layer} passes={passes} style={style} onLoad={onLoad} onError={onError} />;
    return <img key={id} data-avatar-slot={slot} src={source} alt="" draggable={false} onLoad={onLoad ? (event) => {
      void event.currentTarget.decode().then(() => onLoad(id), () => onError?.(id));
    } : undefined} onError={() => onError?.(id)} style={style} />;
  });
}

export function WebAvatarPng({ scene, templateId, label, className, fallback }: {
  scene: AvatarScene<string>; templateId: AvatarTemplateId; label: string; className: string; fallback: ReactNode;
}) {
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(scene.layers.length);
  return <span className={className} role={label ? 'img' : undefined} aria-label={label || undefined}
    data-avatar-renderer={ready ? 'png' : 'procedural'}
    data-avatar-template={ready ? templateId : undefined}
    style={{ position: 'relative', overflow: 'hidden', backgroundColor: ready ? scene.background : undefined }}>
    {!ready && fallback}
    {!failed && <span aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: ready ? 1 : 0 }}>
      <AvatarPngLayers scene={scene} onLoad={didLoad} onError={didFail} />
    </span>}
  </span>;
}
