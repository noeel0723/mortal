import { activeFwbList } from './adultLife.ts';
import { activeRomances, romanceFor } from './love.ts';
import { communicationEnded, relationshipState } from './relationships.ts';
import { familyRelation } from './kinship.ts';
import { hasMetPlayer } from './introductions.ts';
import { allContacts, isFamily, npcProfile } from './npcs.ts';
import { friendshipLabels, friendshipStage } from './friendships.ts';
import { isPeer } from './school.ts';
import { isWorkAcquaintance, isWorkContact } from './workplace.ts';
import type { Contact, Life } from './types.ts';

export function friendshipLabel(life: Life, person: Contact) {
  const stage = friendshipStage(life, person);
  if (stage === 'acquaintance' && person.bond.resentment >= 55 && person.bond.trust < 35) return 'Rival';
  return friendshipLabels[stage];
}

export function relationshipGroups(life: Life, includePassive = false, includeFamilyHistory = false) {
  const matching = life.pending === 'social-dating-match' || life.pending === 'social-casual-match' || life.pending === 'social-hookup' ||
    life.social.pendingEncounter === 'social-hookup';
  const known = allContacts(life).filter(({ id }) => hasMetPlayer(life, id) && (!matching || id !== life.social.pendingPerson));
  const romances = activeRomances(life);
  const partnerIds = new Set(romances.filter(({ status }) => status !== 'married').map(({ person }) => person));
  const spouseIds = new Set(romances.filter(({ status }) => status === 'married').map(({ person }) => person));
  const fwbIds = new Set(activeFwbList(life).map(({ person }) => person));
  const kin = new Map(known.map(({ id }) => [id, familyRelation(life, id)]));
  const living = known.filter(({ alive }) => alive);
  const familyContacts = includeFamilyHistory ? known : living;
  const shown = living.filter(({ id }) => !relationshipState(life, id)?.archived || !!kin.get(id) || partnerIds.has(id) || spouseIds.has(id) || fwbIds.has(id));
  const side = (id: string) => kin.get(id) ?? '';
  const social = shown.filter(({ id }) => !isFamily(life, id) && !partnerIds.has(id) && !fwbIds.has(id));
  const prospects = social.filter(({ id }) => !communicationEnded(life, id) && ['getting-to-know', 'interest'].includes(romanceFor(life, id)?.status ?? ''));
  const prospectIds = new Set(prospects.map(({ id }) => id));
  const friends = social.filter((person) => !prospectIds.has(person.id) && !communicationEnded(life, person.id) &&
    'friend' in person && person.friend && friendshipStage(life, person) !== 'former');
  const active = new Set([...friends, ...prospects].map(({ id }) => id));
  const former = social.filter((person) => !active.has(person.id) && (communicationEnded(life, person.id) ||
    romanceFor(life, person.id)?.ended != null || friendshipStage(life, person) === 'former' ||
    friendshipLabel(life, person) === 'Rival' || lostContact(life, person)));
  const past = new Set(former.map(({ id }) => id));
  return {
    parents: familyContacts.filter(({ id }) => ['parent', 'step-parent'].includes(side(id))),
    family: familyContacts.filter(({ id }) => spouseIds.has(id) || life.social.parents[id]?.includes('self')),
    relatives: familyContacts.filter(({ id }) => ['sibling', 'half-sibling', 'step-sibling', 'grandparent'].includes(side(id))),
    extended: familyContacts.filter(({ id }) => ['grandchild', 'aunt-uncle', 'cousin', 'niece-nephew', 'parent-in-law', 'sibling-in-law',
      'former-step-parent', 'former-step-sibling'].includes(side(id))),
    partners: living.filter(({ id }) => partnerIds.has(id)),
    fwb: living.filter(({ id }) => fwbIds.has(id) && !isFamily(life, id) && !partnerIds.has(id) && !spouseIds.has(id)),
    prospects,
    friends,
    acquaintances: social.filter((person) => !active.has(person.id) && !past.has(person.id) && 'friend' in person &&
      (isWorkContact(person) ? includePassive || isWorkAcquaintance(person) : person.role === 'Acquaintance' ||
      ('stage' in person && (includePassive || isPeer(person))))),
    former,
    archived: known.filter(({ id, alive }) => alive && relationshipState(life, id)?.archived && !isFamily(life, id) && !partnerIds.has(id) && !fwbIds.has(id)),
    remembered: known.filter(({ alive }) => !alive),
  };
}

export function lostContact(life: Life, person: Contact) {
  return person.role === 'Acquaintance' && 'friend' in person && !person.friend && life.year - npcProfile(life, person).lastInteraction >= 12;
}
