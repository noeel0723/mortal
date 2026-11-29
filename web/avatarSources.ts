import type { AvatarSource } from '../src/portraits/avatarScene';

const pngs = import.meta.glob<string>([
  '../assets/avatars/references/*_adult_base.png',
  '../assets/avatars/layers/**/*.png',
], { eager: true, import: 'default', query: '?url' });

export const webAvatarSource: AvatarSource<string> = (path) => pngs[`../assets/avatars/${path}`];
