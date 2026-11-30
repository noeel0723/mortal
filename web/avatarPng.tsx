import type { ReactNode } from 'react';
import { useAvatarLayerReadiness } from '../src/components/avatarLayerReadiness';
import { avatarClipPath, avatarFramePercent, avatarShapeClipPath } from '../src/portraits/avatarScene';
import type { AvatarScene } from '../src/portraits/avatarScene';

export function AvatarPngLayers({ scene, onLoad, onError }: {
  scene: AvatarScene<string>; onLoad?: (id: string) => void; onError?: (id: string) => void;
}) {
  return scene.layers.map(({ id, slot, source, frame, clips, clipShape }) => <img key={id} data-avatar-slot={slot}
    src={source} alt="" draggable={false} onLoad={() => onLoad?.(id)} onError={() => onError?.(id)}
    style={{ position: 'absolute', ...avatarFramePercent(frame, scene.template),
      clipPath: clipShape ? avatarShapeClipPath(frame, clipShape) : avatarClipPath(frame, clips),
      imageRendering: 'pixelated', maxWidth: 'none' }} />);
}

export function WebAvatarPng({ scene, label, className, fallback }: {
  scene: AvatarScene<string>; label: string; className: string; fallback: ReactNode;
}) {
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(scene.layers.length);
  return <span className={className} role={label ? 'img' : undefined} aria-label={label || undefined}
    data-avatar-renderer={ready ? 'png' : 'procedural'}
    style={{ position: 'relative', overflow: 'hidden', backgroundColor: ready ? scene.background : undefined }}>
    {!ready && fallback}
    {!failed && <span aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: ready ? 1 : 0 }}>
      <AvatarPngLayers scene={scene} onLoad={didLoad} onError={didFail} />
    </span>}
  </span>;
}
