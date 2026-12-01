import type { AvatarSource } from '../src/portraits/avatarScene';
// eslint-disable-next-line import/no-unresolved -- Vite resolves the manifest-backed module.
import runtimePortraitPngs from 'virtual:mortal-avatar-sources';

// Vite emits only files reachable from the approved gameplay catalogs.
export const webAvatarSource: AvatarSource<string> = (path) => runtimePortraitPngs[path];
