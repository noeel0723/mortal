import { useState } from 'react';
import type { AvatarLayer } from '../portraits/avatarScene';

export function useAvatarLayerReadiness(count: number) {
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);
  return {
    failed,
    ready: !failed && loaded.size === count,
    didLoad: (id: string) => setLoaded((previous) => previous.has(id) ? previous : new Set([...previous, id])),
    didFail: () => setFailed(true),
  };
}

export const avatarLayerKey = <T extends string | number>(layers: readonly AvatarLayer<T>[]) =>
  JSON.stringify(layers.map(({ id, source, clips }) => [id, source, clips]));
