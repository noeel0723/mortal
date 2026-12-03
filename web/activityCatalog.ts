import type { Life } from '../src/engine/types';
import type { Emoji } from '../src/theme/tokens';
import type { GamePage } from './playPages';

type ActivityMenuEntry = {
  id: string;
  title: string;
  description: string;
  icon: Emoji;
  route: GamePage;
  visible?: (life: Life) => boolean;
};

export const activityCatalog: readonly ActivityMenuEntry[] = [
  { id: 'doctor', title: 'Doctor', description: 'Seek medical care.', icon: 'medical', route: 'doctor' },
  { id: 'identity', title: 'Identity', description: 'Define your identity', icon: 'person', route: 'identity' },
  { id: 'love', title: 'Love', description: 'Find love and meet new people', icon: 'rose', route: 'love' },
];
