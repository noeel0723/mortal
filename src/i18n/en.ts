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
const exactCurrency = new Intl.NumberFormat('en', {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export const money = (amount: number) => {
  if (!Number.isFinite(amount)) return '$0';
  const cents = Math.round(amount);
  if (cents === 0) return wholeCurrency.format(0);
  return Math.abs(cents) % 100 === 0
    ? wholeCurrency.format(cents / 100)
    : exactCurrency.format(cents / 100);
};
