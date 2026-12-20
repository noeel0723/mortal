import type { Stat } from '../engine/types.ts';

export const en = {
  title: 'Mortal',
  tagline: 'One Life. Infinite Possibilities.',
  continueLife: 'Continue Life',
  newLife: 'New Life',
  savedLives: 'Saved Lives',
  achievements: 'Achievements',
  settings: 'Settings',
  lifeJournal: 'Life Journal',
  ageUp: 'Age Up',
  birth: 'Birth',
  age: (age: number) => `Age ${age}`,
  worldNotice: 'Fictional world',
} as const;

export const statLabels: Record<Stat, string> = {
  health: 'Health', happiness: 'Happiness', smarts: 'Smarts', looks: 'Looks',
  charisma: 'Charisma', discipline: 'Discipline', athleticism: 'Athleticism',
  creativity: 'Creativity', stress: 'Stress', energy: 'Energy', reputation: 'Reputation',
};

const wholeCurrency = new Intl.NumberFormat('en', {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 0, maximumFractionDigits: 0,
});

export const money = (amount: number) => {
  if (!Number.isFinite(amount)) return '$0';
  const dollars = Math.round(amount / 100);
  return wholeCurrency.format(dollars === 0 ? 0 : dollars);
};
