import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useAvatarLayerReadiness } from '../src/components/avatarLayerReadiness';
import { avatarClipPath, avatarFramePercent, avatarShapeClipPath } from '../src/portraits/avatarScene';
import type { AvatarFrame, AvatarLayer, AvatarScene } from '../src/portraits/avatarScene';
import type { AvatarSlot, AvatarTemplateId } from '../src/portraits/avatarManifest';
import { composeHairCanvas, reportInvalidAvatarImage, uncachedAvatarSource } from './avatarHairCanvas';
import { frameWithinViewport } from './portraitFraming';

type LayerFailure = { code: 'image-load-failed' | 'hair-composition-failed'; issue: string };
type LayerCallbacks = { onLoad?: (id: string) => void; onError?: (id: string, failure: LayerFailure) => void };

function RasterLayer({ id, slot, source, style, onLoad, onError }: LayerCallbacks & {
  id: string; slot: AvatarLayer<string>['slot']; source: string; style: CSSProperties;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [retrySource, setRetrySource] = useState<string>();
  useEffect(() => {
    const target = image.current;
    if (!target || !onLoad) return;
    let current = true;
    void target.decode().then(() => {
      if (current) onLoad(id);
    }, (error: unknown) => {
      if (!current) return;
      const retry = retrySource ? undefined : uncachedAvatarSource(source);
      if (retry) {
        setRetrySource(retry);
        return;
      }
      reportInvalidAvatarImage(source);
      onError?.(id, { code: 'image-load-failed', issue: `${id} · ${source} · ${String(error)}` });
    });
    return () => { current = false; };
  }, [id, onError, onLoad, retrySource, source]);
  return <img ref={image} data-avatar-slot={slot} src={retrySource ?? source} alt="" draggable={false} style={style}
    onError={onLoad || !onError ? undefined : () => onError(id, { code: 'image-load-failed', issue: `${id} · ${source}` })} />;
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
    void composeHairCanvas(base, passes).then((composed) => {
      if (!active) return;
      target.width = composed.width;
      target.height = composed.height;
      const ctx = target.getContext('2d');
      if (!ctx) throw Error('Cannot composite hair pigmentation.');
      ctx.drawImage(composed, 0, 0);
      target.dataset.pigmentReady = 'true';
      for (const layer of [base, ...passes]) onLoad?.(layer.id);
    }).catch((error: unknown) => {
      if (active) onError?.(base.id, { code: 'hair-composition-failed', issue: `${base.id} · ${base.source} · ${String(error)}` });
    });
    return () => { active = false; };
  }, [base, passes, onLoad, onError]);
  return <canvas ref={canvas} data-avatar-slot={base.slot} data-gray-levels={[...new Set(passes.map(({ pigment }) => pigment!.level))].join(',')}
    data-elder-pigment={passes.some(({ pigment }) => pigment?.elder) || undefined}
    style={style} aria-hidden="true" />;
}

export const AvatarPngLayers = memo(function AvatarPngLayers({ scene, viewport, smooth = false, slotOpacity, slotClipPathUrl, onLoad, onError }: LayerCallbacks & {
  scene: AvatarScene<string>; viewport?: AvatarFrame; smooth?: boolean; slotOpacity?: Partial<Record<AvatarSlot, number>>; slotClipPathUrl?: Partial<Record<AvatarSlot, string>>;
}) {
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
    const opacity = slotOpacity?.[slot];
    const overrideClip = slotClipPathUrl?.[slot];
    const style = { position: 'absolute', ...(viewport ? frameWithinViewport(frame, viewport) : avatarFramePercent(frame, scene.template)),
      clipPath: overrideClip ?? (clipShape ? avatarShapeClipPath(frame, clipShape) : avatarClipPath(frame, clips)),
      imageRendering: smooth ? 'auto' : 'pixelated', maxWidth: 'none', ...(opacity !== undefined ? { opacity } : {}) } satisfies CSSProperties;
    const passes = pigments.get(id);
    if (passes) return <PigmentedHair key={id} base={layer} passes={passes} style={style} onLoad={onLoad} onError={onError} />;
    return <RasterLayer key={id} id={id} slot={slot} source={source} style={style} onLoad={onLoad} onError={onError} />;
  });
});

type WebAvatarPngProps = {
  scene: AvatarScene<string>; templateId: AvatarTemplateId; label: string; className: string;
  fallback?: ReactNode; recovery?: ReactNode; adapted?: boolean;
  viewport?: AvatarFrame; transparent?: boolean; smooth?: boolean;
};

export function WebAvatarPng(props: WebAvatarPngProps) {
  const { templateId, scene } = props;
  const key = useMemo(() => JSON.stringify([templateId, scene.template.size, scene.layers]), [templateId, scene]);
  return <ReadyAvatar key={key} {...props} />;
}

function ReadyAvatar({ scene, templateId, label, className, fallback, recovery, adapted, viewport, transparent, smooth }: WebAvatarPngProps) {
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(scene.layers.length);
  const recovered = failed && recovery !== undefined;
  const [failure, setFailure] = useState<LayerFailure>();
  const handleError = useCallback((_id: string, problem: LayerFailure) => {
    didFail();
    if (import.meta.env.DEV) setFailure((first) => first ?? problem);
  }, [didFail]);
  return <span className={className} role={label ? 'img' : undefined} aria-label={label || undefined}
    aria-busy={!ready && !failed || undefined}
    data-avatar-renderer={ready || recovered ? 'png' : fallback ? 'procedural' : 'loading'}
    data-avatar-template={ready || recovered ? templateId : undefined}
    data-avatar-adapted={ready && adapted || undefined}
    data-avatar-target-template={import.meta.env.DEV ? templateId : undefined}
    data-avatar-state={recovered ? 'fallback-image' : import.meta.env.DEV ? (ready ? 'ready' : failure?.code ?? 'loading') : undefined}
    data-avatar-required-layers={import.meta.env.DEV ? scene.layers.length : undefined}
    data-avatar-issue={import.meta.env.DEV ? failure?.issue : undefined}
    style={{ position: 'relative', overflow: 'hidden', backgroundColor: ready && !transparent ? scene.background : undefined }}>
    {recovered ? recovery : !ready && fallback}
    {!failed && <span aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: ready ? 1 : 0 }}>
      <AvatarPngLayers scene={scene} viewport={viewport} smooth={smooth} onLoad={didLoad} onError={handleError} />
    </span>}
  </span>;
}
