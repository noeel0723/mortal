import type { AvatarSource } from '../src/portraits/avatarScene';

// Include the prepared web portraits and palettes. Source clothing and reference
// portraits do not belong in the gameplay build or its offline asset list.
const runtimePortraitPngs = import.meta.glob<string>([
  '../assets/avatars/references/male_adult_base.png',
  '../assets/avatars/references/female_adult_base.png',
  '../assets/avatars/layers/aligned/**/*.png',
  '../assets/avatars/layers/palettes/**/*.png',
], { eager: true, import: 'default', query: '?url' });

export const webAvatarSource: AvatarSource<string> = (path) => runtimePortraitPngs[`../assets/avatars/${path}`];
