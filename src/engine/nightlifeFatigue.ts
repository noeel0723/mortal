import { clamp } from './journal.ts';
import type { Life } from './types.ts';

const legacyMarker = 'nightlife:fatigue';
const debtPrefix = `${legacyMarker}:`;

export function nightlifeEnergyDebt(life: Life): number {
  const saved = life.usedActions.find((key) => key.startsWith(debtPrefix));
  if (saved) {
    const amount = Number(saved.slice(debtPrefix.length));
    return Number.isInteger(amount) ? clamp(amount) : 0;
  }
  if (!life.usedActions.includes(legacyMarker)) return 0;

  // V1 recorded the actual clamped energy loss in each outing's Journal entry.
  const age = life.character.age;
  const previousAge = life.journal.findLastIndex((entry) => entry.age < age);
  return life.journal.slice(previousAge + 1).reduce((debt, entry) => {
    const change = entry.changes.energy ?? 0;
    if (entry.age !== age || !change) return debt;
    if (change > 0) return clamp(debt - change);
    return entry.category === 'community' && (entry.text.startsWith('I stopped by a local bar.') ||
      entry.text.startsWith('I spent the evening on the dance floor.')) ? clamp(debt - change) : debt;
  }, 0);
}

function storeDebt(life: Life, amount: number) {
  life.usedActions = life.usedActions.filter((key) => key !== legacyMarker && !key.startsWith(debtPrefix));
  if (amount > 0) life.usedActions.push(`${debtPrefix}${amount}`);
}

export function addNightlifeFatigue(life: Life, loss: number) {
  if (loss > 0) storeDebt(life, clamp(nightlifeEnergyDebt(life) + loss));
}

export function accountForEnergyRecovery(previous: Life, life: Life) {
  const gained = life.character.attributes.energy - previous.character.attributes.energy;
  if (gained <= 0 || !nightlifeEnergyDebt(life)) return;
  const debt = nightlifeEnergyDebt(previous);
  if (debt) storeDebt(life, Math.max(0, debt - gained));
}

export function recoverNightlifeEnergy(life: Life) {
  const attributes = life.character.attributes;
  const gained = Math.min(nightlifeEnergyDebt(life), 100 - attributes.energy);
  if (gained > 0) attributes.energy += gained;
  storeDebt(life, 0);
  return gained;
}
