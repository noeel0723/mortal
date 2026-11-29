import { Image, StyleSheet, View } from 'react-native';
import type { AvatarFrame, AvatarScene } from '../portraits/avatarScene';
import { avatarFramePercent } from '../portraits/avatarScene';
import { useAvatarLayerReadiness } from './avatarLayerReadiness';
import { useMemo } from 'react';
import type { ReactNode } from 'react';

export function NativeAvatarPng({ scene, size, label, fallback }: {
  scene: AvatarScene<number>; size: number; label?: string; fallback: ReactNode;
}) {
  const parts = useMemo(() => scene.layers.flatMap<{ id: string; frame: AvatarFrame; source: number; clip?: AvatarFrame }>(({ id, frame, source, clips }) =>
    clips === undefined ? [{ id, frame, source, clip: undefined }] :
      clips.map((clip, index) => ({ id: `${id}:${index}`, frame, source, clip }))), [scene]);
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(parts.length);
  return <View style={[styles.frame, { width: size, height: size, backgroundColor: ready ? scene.background : undefined }]}
    accessible={!!label} accessibilityRole="image" accessibilityLabel={label}>
    {!ready && fallback}
    {!failed && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
      {parts.map(({ id, frame, source, clip }) => {
        const position = clip ? avatarFramePercent({ ...frame, x: frame.x - clip.x, y: frame.y - clip.y }, { size: [clip.width, clip.height] }) :
          avatarFramePercent(frame, scene.template);
        const image = <Image key={id} source={source} accessible={false} resizeMode="stretch"
          fadeDuration={0} onLoad={() => didLoad(id)} onError={didFail} style={[styles.layer, position]} />;
        return clip ? <View key={id} style={[styles.layer, styles.clip, avatarFramePercent(clip, scene.template)]}>{image}</View> : image;
      })}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden' },
  layer: { position: 'absolute' },
  clip: { overflow: 'hidden' },
});
