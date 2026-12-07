import { homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { isCity } from '../data/geography.ts';
import { personalInterestCatalog } from '../data/interests.ts';
import { books } from '../data/localSocial.ts';
import { cinemaListing } from '../engine/cinema.ts';
import { entertainmentItem } from '../engine/entertainment.ts';
import { entertainmentHistoryLimit } from '../engine/entertainmentTypes.ts';
import { recreationLimit } from '../engine/lifestyleState.ts';
import { personalProjects } from '../engine/personalHobbies.ts';
import { activePrison } from '../engine/prisonState.ts';
import { invitationPayers, invitationStatuses, knownPreferenceLimit, projectAudienceLimit, projectReactions } from '../engine/socialRecreationTypes.ts';
import type { Life } from '../engine/types.ts';
import { validRecreationGuest } from './entertainmentCodec.ts';

const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function validateSocialRecreation(life: Life) {
  const state = life.socialRecreation;
  if (state === undefined) return true;
  if (!object(state) || !object(state.known) || !Array.isArray(state.presentations)) return false;
  const born = life.character.birthYear;
  const date = (year: unknown, first = born) => integer(year, first, life.year);
  for (const [id, topics] of Object.entries(state.known)) {
    const profile = Object.hasOwn(life.social.profiles, id) ? life.social.profiles[id] : undefined;
    if (!profile || !object(topics) || !Object.keys(topics).length || Object.keys(topics).length > knownPreferenceLimit) return false;
    for (const [topic, record] of Object.entries(topics)) {
      if (!Object.hasOwn(personalInterestCatalog, topic) || !object(record) ||
        !date(record.discovered, Math.max(born, profile.firstMeeting?.year ?? profile.met)) || !date(record.updated, record.discovered) ||
        !integer(record.change, -10, 10) || Math.abs(record.change) > (record.updated - record.discovered + 1) * 2) return false;
    }
  }

  const projects = new Map(personalProjects(life).map((item) => [item.id, item]));
  if (state.presentations.length > projects.size * projectAudienceLimit) return false;
  const audiences = new Map<string, Set<string>>();
  const presentationYears = new Set<string>();
  let previous = born;
  for (const item of state.presentations) {
    if (!object(item) || !validRecreationGuest(item.guest) || !projectReactions.includes(item.reaction)) return false;
    const project = projects.get(item.project);
    if (project?.status !== 'completed' || project.ended === undefined || !date(item.year, Math.max(previous, project.ended)) ||
      (item.year === life.year && !Object.hasOwn(life.social.profiles, item.guest.id))) return false;
    const audience = audiences.get(item.project) ?? new Set<string>();
    const yearly = `${item.year}:${item.guest.id}`;
    if (audience.has(item.guest.id) || audience.size >= projectAudienceLimit || presentationYears.has(yearly)) return false;
    audience.add(item.guest.id);
    audiences.set(item.project, audience);
    presentationYears.add(yearly);
    previous = item.year;
  }

  const invitation = state.invitation;
  if (invitation === undefined) return true;
  if (!object(invitation) || !date(invitation.year, born + 5) || invitation.id !== `recreation-${invitation.year}` ||
    !isCity(invitation.city) || !validRecreationGuest(invitation.initiator) || !invitationStatuses.includes(invitation.status) ||
    (invitation.payer !== undefined && !invitationPayers.includes(invitation.payer)) ||
    !integer(invitation.quote, 0, Number.MAX_SAFE_INTEGER) || !integer(invitation.entry, 0, life.journal.length - 1) ||
    life.journal[invitation.entry]?.age !== invitation.year - born || life.journal[invitation.entry]?.category !== 'community' ||
    (invitation.status === 'pending' && (invitation.year !== life.year || life.character.causeOfDeath || activePrison(life) ||
      !Object.hasOwn(life.social.profiles, invitation.initiator.id)))) return false;
  const { plan } = invitation;
  if (!object(plan) || !Array.isArray(plan.guests) || plan.guests.length !== 1 || plan.guests[0] !== invitation.initiator.id ||
    (plan.mode !== 'social' && plan.mode !== 'family') || typeof plan.ref !== 'string') return false;
  const age = Math.min(invitation.year - born, invitation.initiator.age);
  const coveredExternally = invitation.payer === 'host' || invitation.payer === 'parent';
  if (plan.activity === 'cinema') {
    const film = cinemaListing(plan.ref);
    if (!film || film.title !== invitation.title || film.year > invitation.year || age < 8 ||
      (coveredExternally ? invitation.quote !== 0 : invitation.quote <= 0)) return false;
  } else if (plan.activity === 'books') {
    if (!Object.hasOwn(books, plan.ref) || books[plan.ref]?.title !== invitation.title || age < 5 || invitation.quote !== 0) return false;
  } else {
    if (!Object.hasOwn(homeEntertainment, plan.activity) && !Object.hasOwn(venueEntertainment, plan.activity)) return false;
    const option = entertainmentItem(life.seed, invitation.year, invitation.city, plan.activity, plan.ref);
    if (!option || option.title !== invitation.title || age < option.age ||
      (option.fee === 0 ? invitation.quote !== 0 : coveredExternally ? invitation.quote !== 0 : invitation.quote <= 0)) return false;
  }
  if (invitation.status !== 'accepted') return invitation.sequence === undefined;
  if (!integer(invitation.sequence, 1, recreationLimit)) return false;
  const history = life.entertainment ?? [];
  const match = history.find((item) => item.year === invitation.year && item.sequence === invitation.sequence);
  if (match) return match.ref === plan.ref && match.activity === plan.activity && match.city === invitation.city &&
    match.party?.mode === plan.mode && match.party.cost === invitation.quote && match.party.guests[0]?.id === invitation.initiator.id;
  const oldest = history[0];
  return history.length === entertainmentHistoryLimit && !!oldest &&
    (invitation.year < oldest.year || invitation.year === oldest.year && invitation.sequence < oldest.sequence) &&
    (invitation.quote === 0 || life.transactions.some(({ year, amount, detail }) => year === invitation.year && amount === -invitation.quote &&
      detail?.kind === 'entertainment' && detail.sequence === invitation.sequence && detail.ref === plan.ref && detail.activity === plan.activity &&
      detail.city === invitation.city && detail.party?.guests[0]?.id === invitation.initiator.id));
}
