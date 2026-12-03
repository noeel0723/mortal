import { memo, useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useAvatarLayerReadiness } from '../src/components/avatarLayerReadiness';
import { avatarClipPath, avatarFramePercent, avatarShapeClipPath } from '../src/portraits/avatarScene';
import type { AvatarFrame, AvatarLayer, AvatarScene } from '../src/portraits/avatarScene';
import type { AvatarTemplateId } from '../src/portraits/avatarManifest';
import { composeHairCanvas, reportInvalidAvatarImage } from './avatarHairCanvas';
import { frameWithinViewport } from './portraitFraming';

type LayerCallbacks = { onLoad?: (id: string) => void; onError?: (id: string) => void };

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
    }).catch(() => {
      if (active) onError?.(base.id);
    });
    return () => { active = false; };
  }, [base, passes, onLoad, onError]);
  return <canvas ref={canvas} data-avatar-slot={base.slot} data-gray-levels={[...new Set(passes.map(({ pigment }) => pigment!.level))].join(',')}
    data-elder-pigment={passes.some(({ pigment }) => pigment?.elder) || undefined}
    style={style} aria-hidden="true" />;
}

export const AvatarPngLayers = memo(function AvatarPngLayers({ scene, viewport, smooth = false, onLoad, onError }: LayerCallbacks & {
  scene: AvatarScene<string>; viewport?: AvatarFrame; smooth?: boolean;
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
    const style = { position: 'absolute', ...(viewport ? frameWithinViewport(frame, viewport) : avatarFramePercent(frame, scene.template)),
      clipPath: clipShape ? avatarShapeClipPath(frame, clipShape) : avatarClipPath(frame, clips),
      imageRendering: smooth ? 'auto' : 'pixelated', maxWidth: 'none' } satisfies CSSProperties;
    const passes = pigments.get(id);
    if (passes) return <PigmentedHair key={id} base={layer} passes={passes} style={style} onLoad={onLoad} onError={onError} />;
    return <img key={id} data-avatar-slot={slot} src={source} alt="" draggable={false} onLoad={onLoad ? (event) => {
      void event.currentTarget.decode().then(() => onLoad(id), () => {
        reportInvalidAvatarImage(source);
        onError?.(id);
      });
    } : undefined} onError={() => {
      reportInvalidAvatarImage(source);
      onError?.(id);
    }} style={style} />;
  });
});

type WebAvatarPngProps = {
  scene: AvatarScene<string>; templateId: AvatarTemplateId; label: string; className: string; fallback: ReactNode;
  viewport?: AvatarFrame; transparent?: boolean; smooth?: boolean;
};

export function WebAvatarPng(props: WebAvatarPngProps) {
  const { templateId, scene } = props;
  const key = useMemo(() => JSON.stringify([templateId, scene.template.size, scene.layers]), [templateId, scene]);
  return <ReadyAvatar key={key} {...props} />;
}

function ReadyAvatar({ scene, templateId, label, className, fallback, viewport, transparent, smooth }: WebAvatarPngProps) {
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(scene.layers.length);
  return <span className={className} role={label ? 'img' : undefined} aria-label={label || undefined}
    data-avatar-renderer={ready ? 'png' : 'procedural'}
    data-avatar-template={ready ? templateId : undefined}
    style={{ position: 'relative', overflow: 'hidden', backgroundColor: ready && !transparent ? scene.background : undefined }}>
    {!ready && fallback}
    {!failed && <span aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: ready ? 1 : 0 }}>
      <AvatarPngLayers scene={scene} viewport={viewport} smooth={smooth} onLoad={didLoad} onError={didFail} />
    </span>}
  </span>;
}
