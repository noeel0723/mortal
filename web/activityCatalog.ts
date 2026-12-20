import { hasVisionPrescription } from '../src/engine/appearance';
import { petRecords } from '../src/engine/petOwnership';
import { activePrison, prisonPetCare } from '../src/engine/prisonState';
import type { Life } from '../src/engine/types';
import type { Emoji } from '../src/theme/tokens';
import type { GamePage } from './playPages';

export type ActivityMenuEntry = {
  id: string;
  title: string;
  description: string;
  icon: Emoji;
  route: GamePage;
  visible?: (life: Life) => boolean;
};

const notInPrison = (life: Life) => !activePrison(life);

export const defaultFavoriteActivityIds: readonly string[] = ['fame', 'love', 'mind-body', 'pets', 'salon-spa'];
const favoriteStorageKey = 'mortal.favoriteActivities';

export function loadFavoriteActivities(): string[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(favoriteStorageKey) : null;
    if (!raw) return [...defaultFavoriteActivityIds];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors in restricted environments.
  }
  return [...defaultFavoriteActivityIds];
}

export function saveFavoriteActivities(ids: readonly string[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(favoriteStorageKey, JSON.stringify([...new Set(ids)]));
    }
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export const activityCatalog: readonly ActivityMenuEntry[] = [
  { id: 'fame', title: 'Fame', description: 'Manage your fame', icon: 'star', route: 'fame',
    visible: (life) => notInPrison(life) && ((life.fame?.fame ?? 0) > 0 || !!life.fame) },
  { id: 'accessories', title: 'Accessories', description: 'Change what you wear', icon: 'hat', route: 'accessories',
    visible: (life) => notInPrison(life) && (life.character.age >= 1 || hasVisionPrescription(life)) },
  { id: 'adoption', title: 'Adoption', description: 'Meet children available for adoption', icon: 'adoption', route: 'adoption',
    visible: (life) => notInPrison(life) && (life.character.age >= 18 || !!life.social.adoption) },
  { id: 'crime', title: 'Crime', description: 'Take risks and face legal consequences', icon: 'acting', route: 'crime',
    visible: (life) => life.character.age >= 10 || (life.justice?.cases.length ?? 0) > 0 || (life.justice?.incidents.length ?? 0) > 0 || !!activePrison(life) },
  { id: 'doctor', title: 'Doctor', description: 'Seek medical care', icon: 'medical', route: 'doctor' },
  { id: 'emigrate', title: 'Emigrate', description: 'Apply to live in another country', icon: 'world', route: 'emigrate',
    visible: (life) => notInPrison(life) && (life.character.age >= 18 || (life.international?.applications.length ?? 0) > 0 || (life.international?.residences.length ?? 0) > 0) },
  { id: 'entertainment', title: 'Entertainment', description: 'Enjoy movies, music, games, and local events', icon: 'cinema', route: 'entertainment',
    visible: (life) => notInPrison(life) && life.character.age >= 4 },
  { id: 'fertility', title: 'Fertility', description: 'Visit a fertility clinic', icon: 'dna', route: 'fertility',
    visible: (life) => notInPrison(life) && life.character.age >= 18 && (life.character.gender !== 'woman' || life.character.age <= 50) },
  { id: 'hobbies', title: 'Hobbies', description: 'Explore interests and build creative projects', icon: 'art', route: 'hobbies',
    visible: (life) => notInPrison(life) && life.character.age >= 4 },
  { id: 'identity', title: 'Identity', description: 'Define your identity', icon: 'person', route: 'identity',
    visible: (life) => life.character.age >= 10 },
  { id: 'love', title: 'Love', description: 'Find love and meet new people', icon: 'rose', route: 'love',
    visible: (life) => notInPrison(life) && life.character.age >= 18 },
  { id: 'mind-body', title: 'Mind & Body', description: 'Make time for your wellbeing', icon: 'meditation', route: 'mind-body',
    visible: (life) => notInPrison(life) && life.character.age >= 4 },
  { id: 'nightlife', title: 'Nightlife', description: 'Go out after dark', icon: 'nightlife', route: 'nightlife',
    visible: (life) => notInPrison(life) && life.character.age >= 13 },
  { id: 'pets', title: 'Pets', description: 'Adopt or buy a pet', icon: 'pet', route: 'pets',
    visible: (life) => activePrison(life) ? petRecords(life).some((pet) => !!prisonPetCare(life, pet.id)) :
      life.character.age >= 3 || petRecords(life).some((pet) => pet.ownership.known) },
  { id: 'plastic-surgery', title: 'Plastic Surgery', description: 'Consult a cosmetic surgeon', icon: 'surgery', route: 'plastic-surgery',
    visible: (life) => notInPrison(life) && (life.character.age >= 18 || !!life.personalCare?.consultation || !!life.personalCare?.recovery) },
  { id: 'salon-spa', title: 'Salon & Spa', description: 'Book grooming and spa services', icon: 'massage', route: 'salon-spa' },
  { id: 'social-media', title: 'Social Media', description: 'TikTok, Instagram, YouTube & Facebook', icon: 'smartphone', route: 'social-media',
    visible: (life) => notInPrison(life) && life.character.age >= 13 },
  { id: 'vacation', title: 'Vacation', description: 'Plan a trip at home or abroad', icon: 'vacation', route: 'vacation',
    visible: (life) => notInPrison(life) && (life.character.age >= 5 || (life.travel?.history.length ?? 0) > 0 || !!life.travel?.active) },
  { id: 'will', title: 'Will & Testament', description: 'Set how your estate is inherited', icon: 'bonds', route: 'will',
    visible: (life) => notInPrison(life) && life.character.age >= 18 && !life.character.causeOfDeath },
];
