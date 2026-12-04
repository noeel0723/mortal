import { employerById } from '../data/employers.ts';
import { generateNpcAppearanceV2, progressNpcHairAtBoundary } from './npcAppearance.ts';
import { founderGenetics } from './geneticInheritance.ts';
import { recordContactDeath } from './death.ts';
import { clamp, record } from './journal.ts';
import { introductionsList, recordFirstMeeting } from './introductions.ts';
import { npcNamePicker } from './npcNames.ts';
import { seededRandom } from './random.ts';
import type { WorkContact } from './careerTypes.ts';
import type { Contact, Life } from './types.ts';

export const coworkerAcquaintanceThreshold = 70;
export function isWorkContact(person: Contact): person is WorkContact {
  return 'employerId' in person;
}

export function isWorkAcquaintance(person: Contact) {
  return isWorkContact(person) && person.alive && !person.friend && person.bond.affection > coworkerAcquaintanceThreshold;
}

export function canMakeFriend(person: Contact) {
  return isWorkContact(person) || person.role === 'Acquaintance' || person.role === 'Friend' ||
    ('stage' in person && (person.role === 'Classmate' || person.role === 'Student'));
}

export function activeCoworkers(life: Life) {
  return life.career.contacts.filter((person) => isCurrentCoworker(life, person));
}

export function isCurrentCoworker(life: Life, person: WorkContact) {
  return person.employerId === life.career.current?.employerId;
}

export function ensureWorkplace(life: Life, employerId: string) {
  if (life.career.contacts.some((person) => person.employerId === employerId)) return;
  const seed = [...employerId].reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619), life.seed);
  const random = seededRandom(seed);
  const employer = employerById.get(employerId)!;
  const pickName = npcNamePicker(life);
  const roles = ['Supervisor', 'Manager', 'Co-worker', 'Co-worker', 'Co-worker'] as const;
  const occupation = ['Team Supervisor', 'Department Manager', 'Staff Associate', 'Staff Associate', 'Staff Associate'] as const;
  const team = roles.map((role, index): WorkContact => {
    const id = `work-${employerId}-${index}`;
    const identity = pickName(seededRandom(random.integer(0, 0xffffffff)));
    const age = random.integer(index < 2 ? 30 : 21, index < 2 ? 57 : 49);
    const appearance = generateNpcAppearanceV2(life.seed, id, { age, gender: identity.gender });
    return {
      id, ...identity, appearance, genetics: founderGenetics(appearance), employerId, role, friend: false,
      age, occupation: occupation[index]!,
      city: employer.city, health: random.integer(74, 98), alive: true,
      bond: { affection: random.integer(25, 52), trust: random.integer(25, 51), respect: random.integer(36, 62),
        compatibility: random.integer(25, 62), resentment: random.integer(0, 7), familiarity: random.integer(10, 24) },
    };
  });
  life.career.contacts.push(...team);
  for (const person of team) recordFirstMeeting(life, person, `At work with ${employer.name}`);
  record(life, 'career', `I met my team at ${employer.name}: ${introductionsList(team)}.`);
}

export function ageWorkplace(life: Life, maxAge: number, aged = new Set<string>()) {
  for (const person of life.career.contacts) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age += 1;
    if (person.age > 60) person.health = clamp(person.health - 2);
    if (person.age >= maxAge || !person.health) {
      recordContactDeath(life, person, !person.health ? 'Declining health' : 'Natural causes', 'career');
    }
    progressNpcHairAtBoundary(life.seed, person, person.age - 1);
  }
}
