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
  { id: 'accessories', title: 'Accessories', description: 'Change what you wear', icon: 'hat', route: 'accessories' },
  { id: 'adoption', title: 'Adoption', description: 'Meet children available for adoption', icon: 'adoption', route: 'adoption' },
  { id: 'crime', title: 'Crime', description: 'Take risks and face legal consequences', icon: 'acting', route: 'crime' },
  { id: 'doctor', title: 'Doctor', description: 'Seek medical care.', icon: 'medical', route: 'doctor' },
  { id: 'emigrate', title: 'Emigrate', description: 'Apply to live in another country', icon: 'world', route: 'emigrate' },
  { id: 'entertainment', title: 'Entertainment', description: 'Enjoy movies, music, games, and local events', icon: 'cinema', route: 'entertainment' },
  { id: 'fertility', title: 'Fertility', description: 'Visit a fertility clinic', icon: 'dna', route: 'fertility' },
  { id: 'hobbies', title: 'Hobbies', description: 'Explore interests and build creative projects', icon: 'art', route: 'hobbies' },
  { id: 'identity', title: 'Identity', description: 'Define your identity', icon: 'person', route: 'identity' },
  { id: 'love', title: 'Love', description: 'Find love and meet new people', icon: 'rose', route: 'love' },
  { id: 'mind-body', title: 'Mind & Body', description: 'Make time for your wellbeing', icon: 'meditation', route: 'mind-body' },
  { id: 'nightlife', title: 'Nightlife', description: 'Go out after dark', icon: 'nightlife', route: 'nightlife' },
  { id: 'pets', title: 'Pets', description: 'Adopt or buy a pet', icon: 'pet', route: 'pets' },
  { id: 'plastic-surgery', title: 'Plastic Surgery', description: 'Consult a cosmetic surgeon', icon: 'surgery', route: 'plastic-surgery' },
  { id: 'salon-spa', title: 'Salon & Spa', description: 'Book grooming and spa services', icon: 'massage', route: 'salon-spa' },
  { id: 'vacation', title: 'Vacation', description: 'Plan a trip at home or abroad', icon: 'vacation', route: 'vacation' },
];
