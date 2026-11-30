import type { AvatarSource } from '../src/portraits/avatarScene';

const pngs = import.meta.glob<string>([
  '../assets/avatars/references/male_adult_base.png',
  '../assets/avatars/layers/aligned/**/*.png',
  '../assets/avatars/layers/palettes/**/*.png',
  '!../assets/avatars/layers/**/*_female_*.png',
  '!../assets/avatars/layers/**/female_adult_base.skin-*.png',
], { eager: true, import: 'default', query: '?url' });

export const webAvatarSource: AvatarSource<string> = (path) => pngs[`../assets/avatars/${path}`];
