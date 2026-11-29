import { Image, StyleSheet, View } from 'react-native';
import type { AvatarScene } from '../portraits/avatarScene';
import { avatarFramePercent } from '../portraits/avatarScene';
import { useAvatarLayerReadiness } from './avatarLayerReadiness';
import type { ReactNode } from 'react';

export function NativeAvatarPng({ scene, size, label, fallback }: {
  scene: AvatarScene<number>; size: number; label?: string; fallback: ReactNode;
}) {
  const { ready, failed, didLoad, didFail } = useAvatarLayerReadiness(scene.layers.length);
  return <View style={[styles.frame, { width: size, height: size, backgroundColor: ready ? scene.background : undefined }]}
    accessible={!!label} accessibilityRole="image" accessibilityLabel={label}>
    {!ready && fallback}
    {!failed && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
      {scene.layers.map(({ id, frame, source }) => <Image key={id} source={source} accessible={false} resizeMode="stretch"
        fadeDuration={0} onLoad={() => didLoad(id)} onError={didFail} style={[styles.layer, avatarFramePercent(frame, scene.template)]} />)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden' },
  layer: { position: 'absolute' },
});
