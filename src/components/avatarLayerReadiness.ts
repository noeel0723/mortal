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

export const avatarLayerKey = <T>(layers: readonly AvatarLayer<T>[]) => layers.map(({ id }) => id).join('/');
