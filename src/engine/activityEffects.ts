import { clamp } from './journal.ts';
import { relationshipSatisfaction } from './relationships.ts';
import type { ConnectionKind } from './connectionActions.ts';
import type { Contact, Effect, Life, RelationshipResult } from './types.ts';

type BondEffect = Partial<Contact['bond']>;
export type ActivityEffect = { bond: BondEffect; happiness?: number; stress?: number };
type ManagementAction = 'archive' | 'unarchive' | 'mark-close' | 'mark-distant' | 'end-friendship' | 'memorial';

export const connectionEffects = {
  play: { bond: { affection: 5, trust: 2, familiarity: 5 }, happiness: 4, stress: -3 },
  toy: { bond: { affection: 2, familiarity: 1 }, happiness: 2 },
  help: { bond: { trust: 4, affection: 2 }, stress: -3 },
  comfort: { bond: { affection: 5, trust: 4 }, happiness: 3, stress: -5 },
  permission: { bond: { trust: 3, respect: 2 } },
  school: { bond: { affection: 1, trust: 4, familiarity: 2, respect: 2 } },
  problems: { bond: { trust: 4, affection: 2, familiarity: 2 }, stress: -3 },
  future: { bond: { trust: 3, respect: 3, familiarity: 2 } },
  rules: { bond: { trust: 3, respect: 4, resentment: -2 } },
  university: { bond: { trust: 4, respect: 3 }, stress: -3 },
  career: { bond: { trust: 4, respect: 3 }, stress: -3 },
  funding: { bond: { trust: 3, respect: 2 } },
  move: { bond: { trust: 3, respect: 4 } },
  relationships: { bond: { trust: 3, familiarity: 3, compatibility: 2 } },
  visit: { bond: { affection: 5, trust: 2, familiarity: 4 }, happiness: 3 },
  invite: { bond: { affection: 4, trust: 2, familiarity: 4 }, happiness: 3 },
  gather: { bond: { affection: 4, trust: 2, familiarity: 4 } },
  retirement: { bond: { respect: 4, familiarity: 3 } },
  care: { bond: { affection: 4, trust: 5, respect: 4 } },
  appointment: { bond: { trust: 5, respect: 4 } },
  living: { bond: { trust: 3, respect: 4, resentment: -1 } },
  money: { bond: { trust: 4, respect: 3 } },
  emotional: { bond: { affection: 4, trust: 5 } },
  advice: { bond: { trust: 4, respect: 3 }, stress: -3 },
  achievement: { bond: { affection: 4, respect: 4 }, happiness: 2 },
  family: { bond: { trust: 3, respect: 2, familiarity: 3 } },
  stories: { bond: { affection: 3, familiarity: 4, respect: 3 }, happiness: 2 },
  birthday: { bond: { affection: 5, trust: 2, familiarity: 3 }, happiness: 3 },
  deep: { bond: { trust: 4, familiarity: 3, compatibility: 3 } },
  secret: { bond: { trust: 5, familiarity: 2 } },
  reminisce: { bond: { affection: 4, familiarity: 3 }, happiness: 2 },
  reconnect: { bond: { affection: 2, trust: 3, resentment: -2 } },
  'child-play': { bond: { affection: 5, familiarity: 5, trust: 2 }, happiness: 4 },
  'basic-skills': { bond: { trust: 3, respect: 2, familiarity: 3 } },
  'child-comfort': { bond: { affection: 4, trust: 5 } },
  'school-event': { bond: { affection: 4, trust: 3, familiarity: 2 } },
  responsibility: { bond: { trust: 3, respect: 4 } },
  'family-time': { bond: { affection: 5, trust: 2, familiarity: 5 }, happiness: 4, stress: -3 },
  boundaries: { bond: { trust: 3, respect: 4, resentment: -2 } },
  ambitions: { bond: { affection: 3, trust: 4, respect: 2 } },
  independence: { bond: { trust: 3, respect: 4 } },
  'support-university': { bond: { trust: 4, respect: 3 } },
  'help-housing': { bond: { trust: 4, respect: 3, familiarity: 2 } },
  wedding: { bond: { affection: 5, trust: 2, familiarity: 3 }, happiness: 3 },
  grandchildren: { bond: { affection: 5, trust: 2, familiarity: 4 }, happiness: 3 },
} as const satisfies Record<Exclude<ConnectionKind, ManagementAction>, ActivityEffect>;

export function changeBond(person: Contact, effects: BondEffect, weight: number) {
  for (const key of Object.keys(effects) as (keyof BondEffect)[]) {
    person.bond[key] = clamp(person.bond[key] + Math.round(effects[key]! * weight));
  }
}

export function tenseInteraction(person: Contact, weight: number) {
  if (weight <= -.35) changeBond(person, { affection: -2, trust: -4, resentment: 4 }, -weight);
}

export function socialMood(life: Life, happiness = 0, stress = 0): Effect {
  const count = life.usedActions.filter((entry) => entry === 'social:mood').length;
  const scale = count < 3 ? 1 : count < 6 ? .5 : 0;
  const mood = Math.round(happiness > 0 ? happiness * scale : happiness);
  const pressure = Math.round(stress < 0 ? stress * scale : stress);
  if (mood > 0 && life.character.attributes.happiness < 100 || pressure < 0 && life.character.attributes.stress > 0) {
    life.usedActions.push('social:mood');
  }
  return { ...(mood && { happiness: mood }), ...(pressure && { stress: pressure }) };
}

export function relationshipSnapshot(life: Life, person: Contact) {
  return { score: relationshipSatisfaction(life, person), bond: { ...person.bond } };
}

export function relationshipResult(life: Life, person: Contact, previous: ReturnType<typeof relationshipSnapshot>): RelationshipResult {
  const bond: RelationshipResult['bond'] = {};
  for (const key of Object.keys(previous.bond) as (keyof BondEffect)[]) {
    const before = previous.bond[key];
    const after = person.bond[key];
    if (before !== after) bond[key] = { before, after };
  }
  return { person: person.id, before: previous.score, after: relationshipSatisfaction(life, person), bond };
}
