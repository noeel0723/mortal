import { createAppearanceCatalog } from '../src/engine/appearanceCatalog.ts';
import { activeGenders } from '../src/data/veyra.ts';
import { webAvatarSource } from './avatarSources.ts';

export const webAppearanceCatalog = createAppearanceCatalog(webAvatarSource);
export const webNewLifeGenders = activeGenders;
