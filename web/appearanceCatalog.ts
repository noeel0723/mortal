import { createAppearanceCatalog } from '../src/engine/appearanceCatalog.ts';
import { webAvatarSource } from './avatarSources.ts';

export const webAppearanceCatalog = createAppearanceCatalog(webAvatarSource);
