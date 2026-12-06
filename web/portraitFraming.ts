import { avatarFramePercent } from '../src/portraits/avatarScene.ts';
import type { AvatarFrame, AvatarScene } from '../src/portraits/avatarScene.ts';

export function faceViewport({ template: { size: [width, height], anchors }, layers }: Pick<AvatarScene<string>, 'template' | 'layers'>,
  framing: 'face' | 'head' = 'face'): AvatarFrame {
  const { crown: [center, scalp], chin: [, chin], neck: [, neck] } = anchors;
  const hairTop = layers.reduce((top, { slot, frame, pigment }) =>
    !pigment && (slot === 'frontHair' || slot === 'backHair') ? Math.min(top, frame.y) : top, scalp);
  const hat = layers.find(({ slot }) => slot === 'headwear')?.frame;
  const padding = width * .025;
  const top = Math.min(scalp - height * .07, hairTop, hat?.y ?? scalp) - padding;
  const bottom = Math.min(height, framing === 'head' ? chin + height * .015 : Math.max(chin + height * .22, neck + height * .14));
  const size = Math.min(width, height, Math.max(width * (framing === 'head' ? .59 : .77), bottom - top, (hat?.width ?? 0) + padding * 2));
  const centerLeft = center - size / 2;
  const left = hat ? Math.min(centerLeft, hat.x - padding) : centerLeft;
  const right = hat ? Math.max(left + size, hat.x + hat.width + padding) : left + size;
  const y = framing === 'head' ? bottom - size : Math.max(0, Math.min(height - size, bottom - size));
  return { x: Math.max(0, Math.min(width - size, right - size)), y,
    width: size, height: size };
}

export function frameWithinViewport(frame: AvatarFrame, viewport: AvatarFrame) {
  return avatarFramePercent({ ...frame, x: frame.x - viewport.x, y: frame.y - viewport.y },
    { size: [viewport.width, viewport.height] });
}
