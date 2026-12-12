import { stats } from './types.ts';
import type { Category, Effect, JournalEntry, Life, LifeEvent } from './types.ts';
import type { CountryId } from '../data/geography.ts';
import type { IncomeSource, TransactionCategory, TransactionDetail } from './financeTypes.ts';
import { consumePendingTemplate } from './stories.ts';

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
  const templateId = consumePendingTemplate(life, text);
  life.journal.push({ age: character.age, category, text, changes, ...(templateId ? { templateId } : {}) });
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

export function recentLifeEvents(life: Life) {
  const recent: JournalEntry[] = [];
  for (let index = life.journal.length - 1; index >= 0; index--) {
    const entry = life.journal[index]!;
    if (life.character.age - entry.age >= 8) break;
    if (entry.event) recent.push(entry);
  }
  return recent;
}

export function identifyScheduledConsequences(life: Life) {
  if (life.scheduled.every(({ id }) => id !== undefined)) return;
  const taken = new Set(life.scheduled.flatMap(({ id }) => id === undefined ? [] : [id]));
  for (const { consequenceId } of life.journal) if (consequenceId !== undefined) taken.add(consequenceId);
  // Old rows have no source decision. Preserve each occurrence in its saved order.
  let sequence = 0;
  life.scheduled = life.scheduled.map((consequence) => {
    if (consequence.id !== undefined) return consequence;
    let id: string;
    do {
      id = `legacy:${consequence.year}:${sequence++}`;
    } while (taken.has(id));
    taken.add(id);
    return { ...consequence, id };
  });
}

export function settleScheduledConsequences(life: Life) {
  if (!life.scheduled.some(({ year }) => year <= life.year)) return;
  identifyScheduledConsequences(life);
  const due = life.scheduled.filter(({ year }) => year <= life.year).sort((a, b) => a.year - b.year);
  life.scheduled = life.scheduled.filter(({ year }) => year > life.year);
  const processed = new Set<string>();
  for (const { consequenceId } of life.journal) if (consequenceId !== undefined) processed.add(consequenceId);
  for (const { id, text, effects } of due) {
    if (id === undefined || processed.has(id)) continue;
    record(life, 'decision', text, effects);
    life.journal.at(-1)!.consequenceId = id;
    processed.add(id);
  }
}
