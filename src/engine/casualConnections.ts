import { datingIntent } from './dating.ts';
import { activeFwbFor, startFwbFromFollowup } from './adultLife.ts';
import { adultMinimumAge } from '../data/adultLife.ts';
import { afterpartyFollowupAnswer, afterpartyFollowupPrompt, isAfterpartyFollowup } from './afterpartyStories.ts';
import { recordNotice } from './eventNotices.ts';
import { matchesDeclaredLoveInterest } from './identity.ts';
import { clamp } from './journal.ts';
import { changeRomance, isActiveRomance, romanceFor } from './love.ts';
import { ensureNpc, npcRandom, remember } from './npcs.ts';
import { attraction, closeConnection, communicationEnded, earlyConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { pickStory } from './stories.ts';
import type { CasualResponse, Contact, Life } from './types.ts';

export const casualResponses = ['keep-in-touch', 'acquaintances', 'romantic-interest', 'fwb', 'end-contact'] as const;

export function offerCasualFollowup(life: Life, person: Contact, enjoyment: number, afterparty = false) {
  const existingFwb = activeFwbFor(life, person.id);
  if (existingFwb) {
    ensureNpc(life, person).casualContact = 'connected';
    existingFwb.encounters += 1;
    existingFwb.lastMeetYear = life.year;
    existingFwb.chemistry = clamp(existingFwb.chemistry + (enjoyment >= 70 ? 5 : 3));
    return;
  }
  if (life.notices.some(({ details }) => details?.kind === 'casual-followup' && details.person === person.id)) return;
  recordNotice(life, 'community', 'After the Encounter',
    afterparty ? afterpartyFollowupPrompt(life, person) : `I wondered what kind of contact, if any, I wanted to keep with ${person.name}.`).details =
    { kind: 'casual-followup', person: person.id, enjoyment };
}

export function answerCasualFollowup(life: Life, entry: number, response: CasualResponse) {
  const notice = life.notices[0];
  const detail = notice?.details;
  if (notice?.entry !== entry || detail?.kind !== 'casual-followup' || !casualResponses.includes(response) || life.character.age < 18) {
    return 'This follow-up is no longer available.';
  }
  const person = findContact(life, detail.person);
  if (response === 'fwb' && (life.character.age < adultMinimumAge || (person?.age ?? 0) < adultMinimumAge)) {
    return `FWB arrangements require both people to be at least ${adultMinimumAge}.`;
  }
  if ((response === 'romantic-interest' || response === 'fwb') && person?.alive && !matchesDeclaredLoveInterest(life, person.gender)) {
    return 'They are outside your current dating interest.';
  }
  life.notices.shift();
  if (!person?.alive || person.age < 18 || isActiveRomance(romanceFor(life, person.id)) || communicationEnded(life, person.id)) return null;
  const previous = romanceFor(life, person.id);
  const profile = ensureNpc(life, person);
  const { name } = person;
  const afterparty = isAfterpartyFollowup(life.journal[entry]?.text ?? '', person);
  const narrative = (outcome: Parameters<typeof afterpartyFollowupAnswer>[2], regular: string) =>
    afterparty ? afterpartyFollowupAnswer(life, person, outcome) : regular;
  let title: string;
  let story: string;
  if (response === 'end-contact') {
    const endLine = pickStory(life, `casual-end:${person.id}`, [
      `I told ${name} I didn’t want to stay in touch. We wished each other well and said goodbye.`,
      `I let ${name} know I’d rather leave things where they were, and we parted on polite terms.`,
    ], {});
    if (earlyConnection(life, person.id)) {
      closeConnection(life, person, narrative('end', endLine));
      return null;
    }
    profile.casualContact = 'closed';
    title = 'Communication Ended';
    story = narrative('end', endLine);
  } else if (response === 'fwb') {
    const result = startFwbFromFollowup(life, person, detail.enjoyment);
    title = result.title;
    story = result.story;
  } else if (response === 'acquaintances') {
    delete profile.casualContact;
    title = 'We Left It There';
    story = narrative('acquaintances', pickStory(life, `casual-acq:${person.id}`, [
      `I said goodbye to ${name} and left our earlier relationship as it was.`,
      `${name} and I agreed to keep things casual and go back to being acquaintances.`,
    ], {}));
  } else {
    const stays = npcRandom(life, `casual-contact:${person.id}:${entry}`, life.year).next() <
      .24 + profile.traits.sociability / 370 + detail.enjoyment / 290;
    const intent = datingIntent(life, person, 'date');
    const interest = attraction(life, person);
    const mutual = response === 'romantic-interest' && stays && previous?.ended == null && intent.allowed && interest > 0 &&
      npcRandom(life, `casual-romance:${person.id}:${entry}`, life.year).next() * 100 <
        Math.min(84, 16 + interest * .62 + detail.enjoyment * .22 + intent.adjustment);
    if (mutual) {
      title = 'Mutual Interest';
      story = narrative('mutual', pickStory(life, `casual-mutual:${person.id}`, [
        `${name} said the interest was mutual. We agreed to get to know each other at our own pace.`,
        `${name} smiled and said they had been hoping I felt the same way. We decided to see where things go.`,
      ], {}));
      changeRomance(life, person.id, 'getting-to-know', story);
      profile.casualContact = 'connected';
    } else if (stays) {
      title = 'Keeping in Touch';
      story = response === 'romantic-interest' ? narrative('friendly', pickStory(life, `casual-friendly:${person.id}`, [
        `${name} preferred to keep in touch without dating. I respected their answer.`,
        `${name} told me they liked my company, though they weren’t looking to date. We agreed to stay friendly.`,
      ], {})) : narrative('contact', pickStory(life, `casual-contact:${person.id}`, [
        `${name} wanted to keep in touch too. We agreed we could message each other.`,
        `${name} exchanged numbers with me, and we agreed to check in sometime.`,
      ], {}));
      profile.casualContact = 'connected';
    } else if (earlyConnection(life, person.id)) {
      closeConnection(life, person, narrative('refused', pickStory(life, `casual-refused:${person.id}`, [
        `${name} said they didn’t want further contact. I respected their decision.`,
        `${name} told me it was best if we went our separate ways. I respected how they felt.`,
      ], {})));
      return null;
    } else {
      profile.casualContact = 'closed';
      title = 'We Went Our Separate Ways';
      story = narrative('refused', pickStory(life, `casual-closed:${person.id}`, [
        `${name} said they didn’t want to stay in touch. I respected their decision.`,
        `${name} preferred to leave the night as a one-time thing. We said goodbye and moved on.`,
      ], {}));
    }
  }
  remember(life, person, story);
  recordNotice(life, 'community', title, story);
  return null;
}
