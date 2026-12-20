import { worldForCity } from './internationalWorld.ts';
import { venueFor } from '../data/localVenues.ts';
import { assetPrestigeBonusForNpc, playerAssetPrestige } from './assetPrestige.ts';
import { contextualStyle } from './personalStyle.ts';
import { skillsForInterest } from './hobbies.ts';
import { clamp } from './journal.ts';
import { npcProfile, npcRandom } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { attraction } from './relationships.ts';
import { pickStory } from './stories.ts';
import type { City, Contact, Life } from './types.ts';

export const firstDateVenues = {
  coffee: { label: 'Coffee Date', icon: 'coffee', price: 240, health: 15, interests: ['cooking', 'reading'], social: 45,
    scene: 'met for coffee at a small café' },
  park: { label: 'Walk in the Park', icon: 'park', price: 0, health: 25, interests: ['hiking', 'gardening', 'photography'], social: 38,
    scene: 'walked through the park together' },
  cinema: { label: 'Cinema', icon: 'cinema', price: 480, health: 18, interests: ['acting', 'writing', 'photography'], social: 35,
    scene: 'caught a film at the cinema' },
  restaurant: { label: 'Restaurant', icon: 'restaurant', price: 900, health: 20, interests: ['cooking', 'foreign-languages'], social: 56,
    scene: 'shared a table at a local restaurant' },
  museum: { label: 'Art Museum', icon: 'art', price: 380, health: 25, interests: ['sketching', 'photography', 'reading'], social: 42,
    scene: 'browsed the galleries at the art museum' },
  concert: { label: 'Music Concert', icon: 'music', price: 1250, health: 35, interests: ['music', 'singing'], social: 72,
    scene: 'went to a live music concert' },
} as const;
export type FirstDateVenue = keyof typeof firstDateVenues;

export const firstDateLocation = (city: City, venue: FirstDateVenue) => venue === 'coffee' ? venueFor(city, 'cafe') :
  venue === 'restaurant' ? venueFor(city, 'restaurant') : undefined;

export function firstDatePrice(life: Life, person: Contact, venue: FirstDateVenue) {
  return localExpense(worldForCity(life, person.city), person.city, firstDateVenues[venue].price);
}

export function firstDateIssue(life: Life, person: Contact, venue: FirstDateVenue) {
  if (!Object.hasOwn(firstDateVenues, venue)) return 'Choose an available date venue.';
  const item = firstDateVenues[venue];
  if (Math.min(life.character.attributes.health, person.health) < item.health) return 'You both need to feel well enough for this venue.';
  return life.character.bank < firstDatePrice(life, person, venue) ? 'Your balance does not cover this date.' : null;
}

export function firstDateOutcome(life: Life, person: Contact, venue: FirstDateVenue) {
  const item = firstDateVenues[venue];
  const profile = npcProfile(life, person);
  const interests = new Set<string>(item.interests.flatMap((interest) => [interest, ...skillsForInterest(interest)]));
  const enjoys = profile.interests.some((interest) => interests.has(interest) || skillsForInterest(interest).some((skill) => interests.has(skill)));
  const sharedVenue = enjoys && life.skills.hobbies.some((interest) => interests.has(interest));
  const random = npcRandom(life, `first-date:${person.id}:${venue}`, life.year);
  const { health, stress } = life.character.attributes;
  const { familiarity, trust, resentment } = person.bond;
  const timing = random.integer(-18, 18);
  const surroundings = pickStory(life, `first-date-scene:${person.id}:${venue}:${timing < -5 ? 'rough' : timing > 5 ? 'smooth' : 'steady'}`,
    timing < -5 ? [
      'A delay threw off our plans at the start.',
      'It was much louder and busier than we expected.',
      'Getting a spot took longer than either of us planned.',
    ] : timing > 5 ? [
      'We found a quiet spot away from the crowd.',
      'The timing worked out even better than we expected.',
      'The atmosphere felt relaxed right from the start.',
    ] : [
      'We settled into the outing at our own pace.',
      'Things went about as smoothly as we had hoped.',
      'It took a few minutes to warm up, then the pace felt natural.',
    ], {});
  const prestige = playerAssetPrestige(life);
  const prestigeLift = Math.round(assetPrestigeBonusForNpc(life, person) * 0.5);
  const quality = clamp(Math.round(18 + attraction(life, person) * .36 + trust * .14 + familiarity * .11 +
    profile.traits.empathy * .10 + (health + person.health) * .07 - stress * .17 - resentment * .20 -
    Math.abs(profile.traits.sociability - item.social) * .18 + (sharedVenue ? 15 : enjoys ? 8 : 0) + timing + contextualStyle(life, 'date', person) + prestigeLift));
  const outcome = quality >= 65 ? 'positive' : quality >= 42 ? 'neutral' : 'disappointing';
  const prestigeNote = outcome === 'positive' && prestige.isLuxuryVehicle && prestige.vehicleName
    ? ` Arriving in my ${prestige.vehicleName} clearly left an impression.`
    : outcome === 'positive' && prestige.isLuxuryHome && prestige.houseName
      ? ` They seemed impressed hearing about my ${prestige.houseName}.`
      : '';
  const ending = pickStory(life, `first-date-end:${person.id}:${venue}:${outcome}`,
    outcome === 'positive' ? [
      'We clicked right away and both wanted to see each other again.',
      'Conversation came easily, and we made plans for a second date before parting.',
      'Neither of us seemed in a hurry to leave, and we agreed to meet again soon.',
    ] : outcome === 'neutral' ? [
      'It was pleasant, though we were still figuring out how we felt.',
      'We enjoyed the company and decided to see how things developed from there.',
      'There were a few warm moments, enough to leave the door open for another date.',
    ] : [
      'Conversation struggled, and we ended the date without making another plan.',
      'The chemistry never quite arrived, and we parted politely at the end.',
      'Long pauses kept creeping in, and we both realized it wasn’t a natural fit.',
    ], {});
  const place = firstDateLocation(person.city, venue);
  const scene = place ? venue === 'coffee' ? `met for coffee at ${place.name}` : `shared a table at ${place.name}` : item.scene;
  return { outcome, quality, story: `${person.name} and I ${scene}. ${surroundings} ${ending}${prestigeNote}` };
}
