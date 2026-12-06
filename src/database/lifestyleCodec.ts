import { isCity } from '../data/geography.ts';
import { gyms, historyLimit, leisureLimit, lifestyleContactLimit, recreationLimit, routines } from '../engine/lifestyleState.ts';
import { allContacts } from '../engine/npcs.ts';
import type { Life } from '../engine/types.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const between = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
const stat = (value: unknown) => between(value, 0, 100);
const cents = (value: unknown) => between(value, 0, Number.MAX_SAFE_INTEGER);

export function validLifestyle(life: Life) {
  const state = life.lifestyle;
  if (state === undefined) return true;
  const born = life.character.birthYear;
  const year = life.year;
  if (!record(state) || ![state.strength, state.endurance, state.mobility, state.recovery, state.sleep, state.nutrition, state.strain].every(stat) ||
    !record(state.habits) || !record(state.current) || !record(state.contacts) || !Array.isArray(state.history) || state.history.length > historyLimit) return false;
  if (!Object.entries(state.habits).every(([id, habit]) => Object.hasOwn(routines, id) && record(habit) && typeof habit.choice === 'string' &&
    Object.hasOwn(routines[id as keyof typeof routines], habit.choice) && between(habit.since, born + 8, year) &&
    (habit.last === undefined || between(habit.last, habit.since, year)) && stat(habit.consistency) &&
    between(habit.streak, 0, year - habit.since) && between(habit.best, habit.streak, year - habit.since) && between(habit.interruptions, 0, year - habit.since))) return false;
  if (!between(state.current.training, 0, 6) || !between(state.current.leisure, 0, leisureLimit) || !cents(state.current.costs) || !record(state.current.participation) ||
    (state.current.recreation !== undefined && !between(state.current.recreation, state.current.leisure, recreationLimit)) ||
    !Object.entries(state.current.participation).every(([id, count]) => Object.hasOwn(routines, id) && between(count, 0, 16))) return false;
  if (!state.history.every((item, index) => record(item) && between(item.year, born + 8, year - 1) &&
    (index === 0 || item.year > state.history[index - 1]!.year) && [item.health, item.conditioning, item.stress, item.happiness,
      item.sleep, item.nutrition, item.consistency].every(stat) && cents(item.costs) && between(item.activity, 0, 8) &&
    (item.milestone === undefined || typeof item.milestone === 'string' && item.milestone.length <= 64))) return false;
  const achievements = state.achievements;
  if (achievements !== undefined && (!Array.isArray(achievements) || achievements.length > 15 ||
    !achievements.every((item) => record(item) && /^(physical|nutrition|sleep|coping|recreation):(3|10|25)$/.test(item.id) && between(item.year, born + 8, year - 1)) ||
    new Set(achievements.map(({ id }) => id)).size !== achievements.length)) return false;
  if (Object.keys(state.contacts).length > lifestyleContactLimit) return false;
  if (Object.keys(state.contacts).length) {
    const ids = new Set(allContacts(life).map(({ id }) => id));
    if (!Object.entries(state.contacts).every(([id, item]) => ids.has(id) && record(item) && stat(item.activity) && stat(item.readiness) &&
      between(item.year, born + 9, year))) return false;
  }
  const gym = state.gym;
  return gym === undefined || record(gym) && Object.hasOwn(gyms, gym.id) && isCity(gym.city) && between(gym.since, born + 16, year) &&
    between(gym.paid, gym.since, year) && cents(gym.paidFee) && typeof gym.auto === 'boolean' && ['active', 'suspended', 'cancelled'].includes(gym.status) &&
    (gym.status !== 'active' || gym.city === life.character.city && (gym.paid === year || !!life.character.causeOfDeath));
}
