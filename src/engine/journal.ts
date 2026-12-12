import { stats } from './types.ts';
import type { Category, Effect, Life, LifeEvent } from './types.ts';
import type { CountryId } from '../data/geography.ts';
import type { IncomeSource, TransactionCategory, TransactionDetail } from './financeTypes.ts';

export const clamp = (value: number) => Math.max(0, Math.min(100, value));

export function postTransaction(life: Life, label: string, amount: number, category: TransactionCategory, detail?: TransactionDetail,
  source?: CountryId | readonly IncomeSource[]) {
  const delta = Math.min(Number.MAX_SAFE_INTEGER - life.character.bank, Math.max(-life.character.bank, amount));
  if (delta !== 0 || (amount === 0 && detail)) {
    let remaining = delta;
    const grossSources = typeof source === 'string' ? [{ country: source, amount: delta }] : source;
    const incomeSources = delta > 0 ? grossSources?.flatMap(({ country, amount }) => {
      const paid = Math.min(remaining, amount);
      remaining -= paid;
      return paid > 0 ? [{ country, amount: paid }] : [];
    }) : undefined;
    life.character.bank += delta;
    life.transactions.push({ year: life.year, label, amount: delta, category, ...(detail ? { detail } : {}),
      ...(incomeSources?.length ? { incomeSources } : {}) });
  }
  return delta;
}

export function record(life: Life, category: Category, text: string, effects: Effect = {}, moneyCategory: TransactionCategory = 'other',
  source?: CountryId, detail?: TransactionDetail) {
  const changes: Effect = {};
  const character = life.character;
  for (const stat of stats) {
    const previous = character.attributes[stat];
    character.attributes[stat] = clamp(previous + (effects[stat] ?? 0));
    if (character.attributes[stat] !== previous) changes[stat] = character.attributes[stat] - previous;
  }
  const delta = postTransaction(life, text, effects.bank ?? 0, moneyCategory, detail, source);
  if (delta !== 0) changes.bank = delta;
  life.journal.push({ age: character.age, category, text, changes });
}

export function recordLifeEvent(life: Life, event: Pick<LifeEvent, 'id' | 'category' | 'effects'>, text: string, participant?: string) {
  record(life, event.category, text, event.effects);
  Object.assign(life.journal.at(-1)!, { event: event.id, ...(participant ? { participant } : {}) });
}

export function currentEventEntry(life: Life, event: string) {
  for (let index = life.journal.length - 1; index >= 0; index--) {
    const entry = life.journal[index]!;
    if (entry.age !== life.character.age) break;
    if (entry.event === event) return entry;
  }
}

export function settleScheduledConsequences(life: Life) {
  const due = life.scheduled.filter(({ year }) => year <= life.year).sort((a, b) => a.year - b.year);
  life.scheduled = life.scheduled.filter(({ year }) => year > life.year);
  const processed = new Set<string>();
  for (const { year, text, effects } of due) {
    const key = `${year}:${text}`;
    const dueAge = year - life.character.birthYear;
    if (processed.has(key) || life.journal.some((entry) => entry.age >= dueAge && entry.category === 'decision' && entry.text === text)) continue;
    processed.add(key);
    record(life, 'decision', text, effects);
  }
}
