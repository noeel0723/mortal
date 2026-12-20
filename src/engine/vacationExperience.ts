import { venueFor } from '../data/localVenues.ts';
import { cityIdFor } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { activeFwbFor } from './adultLife.ts';
import { changeBond, relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { recordNotice } from './eventNotices.ts';
import { startIllness } from './health.ts';
import { introductionsList, recordFirstMeeting } from './introductions.ts';
import { applyLove, changeRomance, loveIssue, romanceFor } from './love.ts';
import { commitMedicalPayment, medicalEntry, medicalPayment } from './medicalFinance.ts';
import { allContacts, communicationCapacity, makeNpc, npcRandom, remember } from './npcs.ts';
import { indexedCents } from './pricing.ts';
import { postTransaction, record } from './journal.ts';
import { communicationEnded, relationshipMemory, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability } from './socialContext.ts';
import { pickStory } from './stories.ts';
import { travelEvent, vacationEventLimit, vacationExtrasLabel, vacationStopId } from './travelTypes.ts';
import type { ActiveVacation, DestinationMarket, VacationPlan, VacationScenario } from './travelTypes.ts';
import type { City, Contact, Life } from './types.ts';
import type { Emoji } from '../theme/tokens.ts';
import { money } from '../i18n/en.ts';

const residentId = (city: City) => `npc-travel-${cityIdFor(city)}`;

function residentPool(life: Life, city: City) {
  const origin = residentId(city);
  return allContacts(life).filter((person) => person.alive && person.city === city &&
    (person.id === origin || person.id.startsWith(`${origin}-`)) && !communicationEnded(life, person.id) &&
    !availability(life, person, { key: 'vacation-catch-up' })).sort((a, b) => a.id.localeCompare(b.id));
}

export function chooseVacationScenario(life: Life, booking: string, plan: VacationPlan, market: DestinationMarket,
  previous: readonly VacationScenario[] = []): VacationScenario {
  const { health, stress } = life.character.attributes;
  const recovery = life.lifestyle?.recovery ?? 60;
  const random = npcRandom(life, `${booking}:${plan.destination}:experience:${previous.length}`, life.year);
  const risks: VacationScenario[] = ['expense', ...(plan.transport === 'flight' ? ['delay', 'luggage'] as const : []),
    ...(plan.companions.length ? ['disagreement'] as const : []), ...(health < 78 ? ['illness', 'accident'] as const : ['illness'] as const)];
  const risk = .15 + Math.max(0, stress - 45) / 220 + Math.max(0, 70 - health) / 200 + Math.max(0, 60 - recovery) / 250 +
    Math.max(0, 80 - market.qualityOfLife) / 400 + (life.character.age > 70 ? .03 : 0) +
    (plan.days >= 14 ? .04 : 0) + (plan.flightClass === 'first' ? -.025 : 0) + (plan.accommodation === 'budget' ? .03 : 0);
  const bad = risks.filter((scenario) => !previous.includes(scenario));
  if (random.next() < risk && bad.length) return bad[random.integer(0, bad.length - 1)]!;
  const legal = policyForCity(plan.destination).legal;
  const normal: VacationScenario[] = ['sightseeing', 'food', 'shopping', 'explore', 'cafe', 'meet',
    ...(plan.companions.length ? ['bonding', 'bonding'] as const : []),
    ...(life.character.age >= Math.max(18, legal.club) &&
      plan.companions.every((id) => (findContact(life, id)?.age ?? 0) >= Math.max(18, legal.club)) ? ['nightlife'] as const : []),
    ...(life.character.age >= Math.max(18, legal.adulthood) && !plan.companions.length ? ['romance'] as const : [])];
  if (life.character.personality === 'outgoing') normal.push('meet');
  if (life.character.personality === 'curious') normal.push('explore');
  if (residentPool(life, plan.destination).length) normal.push('meet', 'meet', 'meet');
  if (plan.accommodation === 'luxury') normal.push('food');
  const available = normal.filter((scenario) => !previous.includes(scenario));
  return available[random.integer(0, available.length - 1)]!;
}

export function vacationItinerary(life: Life, booking: string, plan: VacationPlan, market: DestinationMarket) {
  const max = vacationEventLimit[plan.days];
  const count = Math.max(1, max - Number(npcRandom(life, `vacation-length:${booking}:${plan.destination}`).next() < .3));
  const itinerary: VacationScenario[] = [];
  for (let stop = 0; stop < count; stop++) itinerary.push(chooseVacationScenario(life, booking, plan, market, itinerary));
  return itinerary;
}

function returningResident(life: Life, trip: ActiveVacation) {
  const residents = residentPool(life, trip.destination.city);
  if (!residents.length) return undefined;
  const random = npcRandom(life, `resident:${vacationStopId(trip)}`);
  if (communicationCapacity(life) && random.next() < .52) return undefined;
  return residents[random.integer(0, residents.length - 1)];
}

type Experience = {
  title: string; text: string; engage: string; alternate: string; icon: Emoji;
  primary: string; backup: string; extra?: number; health?: number; trouble?: boolean;
};

function tripPrice(trip: ActiveVacation, base: number, medical = false) {
  return indexedCents(base, trip.market.cost, trip.market.priceIndex, medical ? trip.market.medicalIndex : 10000);
}

export function vacationDecision(life: Life) {
  const trip = life.travel?.active;
  if (!trip) return undefined;
  const city = trip.destination.city;
  const cafe = venueFor(city, 'cafe');
  const restaurant = venueFor(city, 'restaurant').name;
  const nightclub = venueFor(city, 'nightclub').name;
  const clinic = venueFor(city, trip.scenario === 'accident' ? 'hospital' : 'clinic').name;
  const company = trip.companions[0]?.name;
  const isFwbTrip = trip.plan.group === 'fwb';
  const drinksAllowed = life.character.age >= policyForCity(city).legal.alcohol;
  const options: Record<VacationScenario, Experience> = {
    sightseeing: { title: 'A City to See', text: `I had an open morning to see ${city}.`, engage: 'Explore on foot', alternate: 'Take an easier route',
      icon: 'camera', primary: `I spent the morning looking around ${city} on foot.`, backup: `I picked one part of ${city} and took my time seeing it.` },
    food: { title: 'Something Local', text: `The menu at ${restaurant} had dishes I’d never tried.`, engage: 'Order something new', alternate: 'Keep the meal simple',
      icon: 'restaurant', primary: `I tried something new at ${restaurant}.`, backup: `I kept the meal simple at ${restaurant} and still enjoyed the stop.`, extra: 280 },
    shopping: { title: 'A Souvenir', text: `I passed a shop in ${city} with an interesting display.`, engage: 'Buy a souvenir', alternate: 'Keep walking',
      icon: 'cart', primary: `I picked up a small souvenir in ${city} to take home.`, backup: `I left the shop empty-handed and kept exploring ${city}.`, extra: 620 },
    explore: { title: 'An Unplanned Afternoon', text: `I could follow my itinerary or see where the streets in ${city} took me.`, engage: 'Try a different route', alternate: 'Stick to the plan',
      icon: 'location', primary: `I turned down unfamiliar streets in ${city} and took my time finding my way back.`, backup: `I stuck to my planned route through ${city} and avoided rushing.` },
    cafe: { title: 'A Quiet Table', text: `I found an open table at ${cafe.name} in ${city}.`, engage: 'Sit and unwind', alternate: 'Get something to go',
      icon: 'coffee', primary: `I stayed at ${cafe.name} long enough to forget the time.`, backup: `I picked up a takeaway at ${cafe.name} and continued through ${city}.` },
    meet: { title: 'Someone Local', text: `There was room at a shared table at ${cafe.name}.`, engage: 'Start a conversation', alternate: 'Keep to myself',
      icon: 'talk', primary: `I sat at the shared table at ${cafe.name} and took in the conversations around me.`, backup: `I spent a quiet break at ${cafe.name}.` },
    nightlife: { title: 'A Night Out', text: `I could hear the music from ${nightclub} outside.`, engage: drinksAllowed ? 'Go dancing' : 'Go dancing alcohol-free',
      alternate: 'Call it an early night', icon: 'nightlife',
      primary: drinksAllowed ? `I danced at ${nightclub} until the crowd started to thin.` : `I spent an alcohol-free evening dancing at ${nightclub}.`,
      backup: `I left the music behind and got an early night in ${city}.`, extra: 420 },
    romance: { title: 'An Unexpected Connection', text: `I had time to meet someone at ${cafe.name} before leaving ${city}.`, engage: 'Chat and see if there’s a spark', alternate: 'Enjoy the café alone',
      icon: 'rose', primary: `I stopped in at ${cafe.name} and made room for conversation.`, backup: `I had a quiet visit to ${cafe.name} on my own.` },
    bonding: isFwbTrip ? {
      title: 'Getaway Chemistry', text: `${company} suggested dinner at ${restaurant} followed by a private night in.`,
      engage: 'Spend the night together', alternate: 'Keep it relaxed', icon: 'rose',
      primary: `${company} and I shared dinner at ${restaurant} and spent a memorable night together in ${city}.`,
      backup: `${company} and I kept the evening low-key back at our place in ${city}.`,
    } : {
      title: 'Time Together', text: `${company} suggested getting a meal together at ${restaurant}.`, engage: 'Share a meal', alternate: 'Take a quiet break',
      icon: 'together', primary: `${company} and I made time for a long meal at ${restaurant}.`,
      backup: `${company} and I chose a quiet break in ${city} instead of going out again.`,
    },
    delay: { title: 'Flight Delay', text: `My flight home from ${city} was delayed.`, engage: 'Ask to be rebooked', alternate: 'Wait for the flight',
      icon: 'calendar', primary: `I asked the airline to rebook my flight from ${city} and finally made it home.`,
      backup: `I spent hours waiting for my flight from ${city} before it was ready to leave.`, trouble: true },
    luggage: { title: 'Missing Luggage', text: `My bag didn’t arrive with me at the airport in ${city}.`, engage: 'Buy essentials', alternate: 'File a report and wait',
      icon: 'files', primary: `I reported the missing bag and bought what I needed to get through the trip in ${city}.`,
      backup: `I filed a missing bag report in ${city} and got through the trip with what I had.`, extra: 780, trouble: true },
    illness: { title: 'Feeling Unwell', text: `I woke up feeling ill in ${city}. I could rest or visit ${clinic}.`, engage: 'Visit the clinic', alternate: 'Rest at the accommodation',
      icon: 'medical', primary: `I went to ${clinic} after feeling unwell on the trip.`,
      backup: `I stayed in and rested instead of going out in ${city} while I felt unwell.`, health: 3, trouble: true },
    expense: { title: 'An Unexpected Cost', text: `A change in my itinerary in ${city} came with an extra fee.`, engage: 'Pay to keep the plan', alternate: 'Change the itinerary',
      icon: 'bank', primary: `I paid the extra charge to keep my itinerary in ${city}.`,
      backup: `I made a new plan in ${city} and avoided the extra charge.`, extra: 920, trouble: true },
    accident: { title: 'An Accident Away From Home', text: `I fell while getting around ${city}. ${clinic} could assess the injury.`, engage: 'Get emergency care', alternate: 'End the outing and rest',
      icon: 'ambulance', primary: `I went to ${clinic} for emergency care after a fall.`,
      backup: `I stopped exploring ${city} after the fall and took the rest of the trip slowly.`, health: 5, trouble: true },
    disagreement: { title: 'Different Plans', text: `${company} and I wanted different things from our last day in ${city}.`,
      engage: 'Talk and compromise', alternate: 'Spend the afternoon apart', icon: 'talk',
      primary: `${company} and I talked through the disagreement in ${city} and found time for both plans.`,
      backup: `${company} and I spent an afternoon apart in ${city} after disagreeing about our plans.`, trouble: true },
  };
  const item = options[trip.scenario];
  const resident = trip.scenario === 'meet' || trip.scenario === 'romance' ? returningResident(life, trip) : undefined;
  if (resident) {
    item.text = `${resident.name} was free to catch up at ${cafe.name} while I was in ${city}.`;
    item.engage = trip.scenario === 'romance' && resident.age >= Math.max(18, policyForCity(city).legal.adulthood) ?
      'Catch up and see if there’s a spark' : `Meet ${resident.name}`;
  }
  const treatment = trip.scenario === 'illness' || trip.scenario === 'accident';
  const accident = trip.scenario === 'accident';
  const visitor = trip.origin.countryId !== trip.destination.countryId;
  const payment = treatment ? medicalPayment(life, tripPrice(trip, accident ? 2100 : 660, true),
    { city, service: accident ? 'emergency' : 'consultation', visitor, publicCare: accident, insured: !visitor }) : undefined;
  const extra = payment?.patient ?? tripPrice(trip, item.extra ?? 0);
  const detail = payment ? `Gross charge ${money(payment.gross)}. Public coverage ${money(payment.public)}. Insurance ${money(payment.insurer)}. Amount due ${money(payment.patient)}.` :
    extra ? `This option costs ${money(extra)}.` : '';
  return { trip, item, extra, payment, cafe, resident, detail, canEngage: life.character.bank >= extra };
}

function localEncounter(life: Life, trip: ActiveVacation, resident?: Contact) {
  const city = trip.destination.city;
  if (resident) return { person: resident, first: false };
  if (!communicationCapacity(life)) return undefined;
  const prefix = residentId(city);
  let sequence = 1;
  while (findContact(life, `${prefix}-${sequence}`)) sequence++;
  const id = `${prefix}-${sequence}`;
  const random = npcRandom(life, id);
  const age = Math.max(trip.age >= 18 ? 18 : 5, Math.min(94, trip.age + random.integer(-4, 6)));
  const person = makeNpc(life, id, age, 'Acquaintance', undefined, { city });
  const venue = venueFor(city, 'cafe');
  life.social.people.push(person);
  recordFirstMeeting(life, person, `On vacation in ${city}`, undefined, {
    kind: 'travel', tripId: trip.id, ...trip.destination, venueId: venue.id,
  });
  relationshipMemory(life, id, 'meeting', 2);
  return { person, first: true };
}

export function finishVacation(life: Life, choice: string, stop?: string) {
  const decision = vacationDecision(life);
  if (!decision || choice !== 'engage' && choice !== 'alternate') return 'This vacation decision is unavailable.';
  if (decision.trip.itinerary && stop !== vacationStopId(decision.trip)) return 'That vacation decision has already passed.';
  const engage = choice === 'engage';
  if (engage && !decision.canEngage) return 'Your balance does not cover this option.';
  const { trip, item, extra, payment, cafe, resident } = decision;
  const city = trip.destination.city;
  const charge = engage ? extra : 0;
  const completed = trip.experiences ?? [];
  const firstStop = completed.length === 0;
  if (charge) postTransaction(life, vacationExtrasLabel(trip.id, trip.itinerary ? completed.length + 1 : undefined),
    -charge, payment ? 'medical' : 'travel');
  if (engage && payment) medicalEntry(life, { patient: 'self', event: 'treatment', detail: item.primary,
    expense: commitMedicalPayment(life, payment) });
  if (!engage && trip.scenario === 'illness') startIllness(life, 'cold', undefined, undefined, false);
  if (!engage && trip.scenario === 'accident') startIllness(life, 'muscle-strain', undefined, undefined, false);

  const earlierTrips = life.travel!.history.filter(({ year }) => year === life.year).length;
  const trouble = !!item.trouble;
  const repaired = engage && (trip.scenario === 'disagreement' || trip.scenario === 'accident' || trip.scenario === 'illness' || trip.scenario === 'delay');
  const satisfaction = !trouble || repaired;
  let story = engage ? item.primary : item.backup;
  const encounter = engage && (trip.scenario === 'meet' || trip.scenario === 'romance') ? localEncounter(life, trip, resident) : undefined;
  let romanticNotice = false;
  if (encounter) {
    const { person, first } = encounter;
    story = first ? `I met ${person.name} at ${cafe.name} in ${city}. We got talking over coffee.` :
      `I caught up with ${person.name} at ${cafe.name} again while I was in ${city}.`;
    if (!first && !earlierTrips && firstStop) changeBond(person, { affection: 2, trust: 1, familiarity: 1 }, 1);
    trackConnection(life, person.id, 'vacation');
    remember(life, person, story);
    const age = Math.max(18, policyForCity(city).legal.adulthood);
    const flirt = { type: 'romance', action: 'flirt', person: person.id } as const;
    if (trip.scenario === 'romance' && Math.min(life.character.age, person.age) >= age && !loveIssue(life, flirt)) {
      romanticNotice = applyLove(life, flirt, (local, welcomed) => {
        if (welcomed && !romanceFor(life, local.id)) {
          story += ` ${local.name} flirted back, and we agreed to keep getting to know each other.`;
          changeRomance(life, local.id, 'getting-to-know', story);
        } else story += welcomed ? ` ${local.name} flirted back.` : ` ${local.name} didn’t return the flirt, so I let it go.`;
        return story;
      }) === null;
    }
  }
  const companions = trip.companions.map(({ id }) => findContact(life, id)).filter((person): person is Contact => !!person?.alive);
  const memories = companions.map((person) => {
    const before = relationshipSnapshot(life, person);
    if (!earlierTrips && firstStop) changeBond(person, satisfaction ? { affection: 2, trust: 2, familiarity: 1 } :
      trip.scenario === 'disagreement' ? { affection: -2, trust: -1, resentment: 2 } : {}, 1);
    const fwb = firstStop ? activeFwbFor(life, person.id) : undefined;
    if (fwb) {
      fwb.lastMeetYear = life.year;
      fwb.chemistry = Math.min(100, Math.max(0, fwb.chemistry + (satisfaction ? 5 : trip.scenario === 'disagreement' ? -3 : 0)));
    }
    trackConnection(life, person.id, 'vacation');
    remember(life, person, trip.scenario === 'disagreement' && !satisfaction ? story :
      `Shared a ${trip.plan.days}-day trip to ${city} with me.`, !satisfaction && trip.scenario === 'disagreement');
    return relationshipResult(life, person, before);
  });
  const company = companions.length ? ` with ${introductionsList(companions)}` : '';
  const experiences = [...completed, { scenario: trip.scenario, story, charge }];
  const next = trip.itinerary?.[experiences.length];
  const effects = { happiness: satisfaction ? firstStop ? earlierTrips ? 2 : 4 : 0 : -1,
    stress: satisfaction ? firstStop ? -2 : 0 : 3, health: item.health ? -(repaired ? 1 : item.health) : 0 };
  if (next) {
    if (trip.itinerary) life.travel!.active = { ...trip, experiences, scenario: next };
    life.pending = travelEvent;
    record(life, 'life', story, effects);
    return null;
  }
  const ending = pickStory(life, 'vacation-return', satisfaction ? [
    `I came home after ${trip.plan.days} days in ${city}${company}, glad I’d taken the trip.`,
    `After ${trip.plan.days} days in ${city}${company}, it felt good to get back home.`,
    `My ${trip.plan.days}-day trip to ${city}${company} left me with something to remember.`,
  ] : [
    `I was ready to go home by the end of my ${trip.plan.days} days in ${city}${company}.`,
    `I made it home after ${trip.plan.days} days in ${city}${company}, grateful to be back.`,
  ], {});
  if (romanticNotice) record(life, 'community', `${story} ${ending}`, effects);
  else {
    const notice = recordNotice(life, 'life', 'Vacation Complete', `${story} ${ending}`, effects);
    if (memories.length) notice.relationships = memories;
  }
  const { itinerary, experiences: _previous, ...details } = trip;
  life.travel!.history.push({ ...details, status: 'completed', extras: experiences.reduce((total, entry) => total + entry.charge, 0),
    experience: story, ...(itinerary ? { experiences } : {}) });
  delete life.travel!.active;
  return null;
}
