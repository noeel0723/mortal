import { worldForCity } from './internationalWorld.ts';
import { venueFor } from '../data/localVenues.ts';
import { facialHairOptions, piercings, routines, salonProviders, salonServices, spaOptions, styleItems, styleSlots, tattoos } from '../data/personalStyle.ts';
import { avatarTemplateFor } from '../portraits/avatarManifest.ts';
import { bakedBasicOutfitLabels } from '../portraits/bakedGameplayOutfits.ts';
import { portraitAge } from '../portraits/portrait.ts';
import type { CareHabit, FacialHair, SalonProvider, SalonService, StyleItem, StyleSlot } from '../data/personalStyle.ts';
import { agingProfile, appearanceIssue, appearanceOptions, mergeAppearance } from './appearance.ts';
import type { Appearance } from './appearance.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { canStartIllness, startIllness } from './health.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import type { IllnessId } from './healthTypes.ts';
import { clamp, postTransaction } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { npcBasicOutfit, npcCatalogGrooming, proceduralGroomingChoices } from './npcAppearance.ts';
import { cosmeticRecoveryIssue, currentRecovery, personalCareState } from './plasticSurgery.ts';
import { localExpense } from './pricing.ts';
import type { Contact, Life } from './types.ts';
import type { NpcProfile } from './socialTypes.ts';

export const historyKinds = ['hairstyle', 'facial-hair', 'style', 'tattoo', 'piercing'] as const;
export type StyleMilestone = { year: number; kind: typeof historyKinds[number]; detail: string };
type Routine = { option: number; since: number; consistency: number };
export type StyleCare = {
  lastYear?: number;
  routines?: Partial<Record<CareHabit, Routine>>;
  owned?: Partial<Record<StyleItem, { year: number; paid: number }>>;
  services?: Partial<Record<SalonService, number>>;
  treatmentSupport?: 6 | 12;
  bodyArt?: { year: number; caseId?: string };
  history?: StyleMilestone[];
};
export type StyleAction = { type: 'personal-style' } & (
  { change: 'routine'; habit: CareHabit; option?: number } |
  { change: 'salon'; service: SalonService; provider: SalonProvider; option?: string } |
  { change: 'beard'; beard: FacialHair } |
  { change: 'buy'; item: StyleItem } |
  { change: 'wear'; slot: StyleSlot; item?: StyleItem } |
  { change: 'outfit'; index: number } |
  { change: 'tattoo'; design?: keyof typeof tattoos } |
  { change: 'piercing'; design?: keyof typeof piercings }
);

export const styleHistoryLimit = 48;
const bodyMedical = 'cosmetic-complication' as const;
export const outfitDefaults = ['Ink Layers', 'Blue Layers', 'Green Knit', 'Plum Jacket', 'Rose Layers'];
export function basicOutfitLabels({ age, gender }: Pick<Life['character'], 'age' | 'gender'>): readonly string[] {
  const templateId = avatarTemplateFor(portraitAge(age), gender);
  if (templateId) return bakedBasicOutfitLabels[templateId];
  return outfitDefaults;
}
function state(life: Life) { return personalCareState(life).style ??= {}; }

export function logStyle(life: Life, kind: StyleMilestone['kind'], detail: string) {
  const style = state(life);
  const history = style.history ?? [];
  const significant = kind === 'tattoo' || kind === 'piercing';
  const next = [...history.filter((entry) => entry.kind !== kind || entry.year !== life.year || significant), { year: life.year, kind, detail }];
  if (next.length > styleHistoryLimit) {
    const olderRoutine = next.findIndex((entry) => entry.kind !== 'tattoo' && entry.kind !== 'piercing');
    next.splice(olderRoutine === -1 ? 0 : olderRoutine, 1);
  }
  style.history = next;
}

export function serviceOptions(service: SalonService): readonly string[] {
  if (service === 'haircut') return appearanceOptions.hair.values;
  if (service === 'color') return appearanceOptions.hairColor.values;
  if (service === 'beard') return facialHairOptions;
  return spaChoices(service).map(({ label }) => label);
}

function spaChoices(service: SalonService) {
  return Object.hasOwn(spaOptions, service) ? spaOptions[service as keyof typeof spaOptions] : [];
}

function salonPreview(appearance: Appearance, service: SalonService, option: string | undefined, age: number) {
  if (!option && service !== 'makeup') return appearance;
  switch (service) {
    case 'haircut': return mergeAppearance(appearance, { hair: option as Appearance['hair'], hairColor: appearance.hairColor }, age);
    case 'color': return { ...appearance, hairColor: option as Appearance['hairColor'], dyed: true as const };
    case 'beard': return { ...appearance, beard: option as FacialHair };
    case 'makeup': return { ...appearance, makeup: true as const };
    default: return appearance;
  }
}

export function stylePreview(life: Life, action: StyleAction): Appearance {
  const app = life.character.appearance;
  if (action.change === 'salon') return salonPreview(app, action.service, action.option, life.character.age);
  if (action.change === 'beard') return { ...app, beard: action.beard };
  if (action.change === 'outfit') return { ...app, outfit: action.index, wear: { ...app.wear, outfit: undefined } };
  if (action.change === 'tattoo') return { ...app, tattoo: action.design };
  if (action.change === 'piercing') return { ...app, piercing: action.design };
  if (action.change !== 'buy' && action.change !== 'wear') return app;
  const slot = action.change === 'buy' ? styleItems[action.item]?.slot : action.slot;
  return slot ? { ...app, wear: { ...app.wear, [slot]: action.item } } : app;
}

type Quote = { fee: number; issue: string | null };
export function styleQuote(life: Life, action: StyleAction): Quote {
  const blocked = appearanceIssue(life, true);
  if (blocked) return { fee: 0, issue: blocked };
  const { age, bank, appearance, city } = life.character;
  const existing = life.personalCare?.style;
  let price = 0;
  let issue: string | null = null;
  switch (action.change) {
    case 'routine': {
      const group = Object.hasOwn(routines, action.habit) && routines[action.habit];
      if (!group || action.option !== undefined && !Object.hasOwn(group.options, action.option)) issue = 'Choose a valid routine.';
      else if (age < 4) issue = 'Available from age 4.';
      else if (existing?.routines?.[action.habit]?.option === action.option) issue = 'This routine is already selected.';
      break;
    }
    case 'salon': {
      if (!Object.hasOwn(salonServices, action.service) || !Object.hasOwn(salonProviders, action.provider))
        return { fee: 0, issue: 'Choose an available provider and service.' };
      const service = salonServices[action.service];
      const provider = salonProviders[action.provider];
      const choices = serviceOptions(action.service);
      const optionPrice = spaChoices(action.service).find(({ label }) => label === action.option)?.price;
      price = Math.round((optionPrice ?? service.price) * provider.scale);
      if (!provider.services.some((item) => item === action.service)) issue = 'This provider does not offer the service.';
      else if (age < service.age) issue = `Available from age ${service.age}.`;
      else if (existing?.services?.[action.service] === life.year) issue = 'This service is already recorded for the year.';
      else if (action.service === 'treatment' && !existing?.routines?.hair) issue = 'Choose a hair care routine first.';
      else if (choices.length > 0 ? !choices.some((item) => item === action.option) : action.option !== undefined) issue = 'Choose a supported style.';
      break;
    }
    case 'beard':
      if (age < 16) issue = 'Available from age 16.';
      else if (!facialHairOptions.includes(action.beard)) issue = 'Choose a facial hair style.';
      else if ((appearance.beard ?? 'Clean Shaven') === action.beard) issue = 'This style is already selected.';
      break;
    case 'outfit':
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= basicOutfitLabels(life.character).length) issue = 'Choose an available outfit.';
      else if (!appearance.wear?.outfit && action.index === appearance.outfit) issue = 'This outfit is already selected.';
      break;
    case 'buy':
      if (!Object.hasOwn(styleItems, action.item)) return { fee: 0, issue: 'Choose an available item.' };
      price = styleItems[action.item].price;
      if (age < 5) issue = 'Shopping is available from age 5.';
      else if (existing?.owned?.[action.item]) issue = 'You already own this item.';
      break;
    case 'wear':
      if (!styleSlots.includes(action.slot) || (action.item && (!Object.hasOwn(styleItems, action.item) ||
        !existing?.owned?.[action.item] || styleItems[action.item].slot !== action.slot))) issue = 'Choose an owned item for that slot.';
      else if (action.slot === 'ear' && !!action.item && appearance.piercing) issue = 'Remove the piercing before using ear clips.';
      else if (appearance.wear?.[action.slot] === action.item) issue = 'This slot already has that selection.';
      break;
    case 'tattoo': case 'piercing': {
      const catalog = action.change === 'tattoo' ? tattoos : piercings;
      const selected = action.design === undefined ? undefined : Object.entries(catalog).find(([id]) => id === action.design)?.[1];
      price = selected?.price ?? (action.change === 'tattoo' ? 1220 : 240);
      const previous = appearance[action.change];
      if (age < 18) issue = 'Local studios offer body art from age 18.';
      else if (life.social.pregnancies?.some(({ mother }) => mother === playerPatient)) issue = 'Elective body art is deferred during pregnancy.';
      else if (action.design !== undefined && !selected) issue = 'Choose a supported design.';
      else if (previous === action.design) issue = 'That design is already selected.';
      else if (existing?.bodyArt?.year === life.year || currentRecovery(life) ||
        life.personalCare?.records?.at(-1)?.year === life.year) issue = 'Allow recovery before another elective session.';
      else if (action.change === 'piercing' && action.design && appearance.wear?.ear) issue = 'Remove your ear clips first.';
      else if (life.character.attributes.health < 55 || !canStartIllness(life, bodyMedical) ||
        life.illnesses.some((item) => item.patient === playerPatient && (item.level === 'severe' || item.urgent))) {
        issue = 'Review your current medical cases first.';
      }
      break;
    }
  }
  const fee = localExpense(worldForCity(life, city), city, price);
  return { fee, issue: issue ?? (bank < fee ? 'Your balance does not cover this choice.' : null) };
}

function updateAppearance(life: Life, action: StyleAction) {
  const app = { ...stylePreview(life, action) };
  if (app.tattoo === undefined) delete app.tattoo;
  if (app.piercing === undefined) delete app.piercing;
  if (app.wear) {
    const wear = Object.fromEntries(Object.entries(app.wear).filter(([, id]) => id !== undefined));
    if (Object.keys(wear).length) app.wear = wear;
    else delete app.wear;
  }
  return app;
}

const salonResults: Partial<Record<SalonService, string>> = {
  treatment: 'The stylist helped me build a maintenance routine.', makeup: 'I left with a touch of cheek and eyelid color.',
  manicure: 'I had my fingernails groomed.', pedicure: 'I had my feet and toenails groomed.',
};

export function applyStyle(life: Life, action: StyleAction) {
  const { issue, fee } = styleQuote(life, action);
  if (issue) return issue;
  const style = state(life);
  if (action.change === 'routine') {
    const prior = style.routines?.[action.habit];
    const routines = { ...style.routines };
    if (action.option === undefined) delete routines[action.habit];
    else routines[action.habit] = { option: action.option, since: life.year, consistency: prior?.consistency ?? 35 };
    style.routines = routines;
    return null;
  }
  if (action.change === 'buy') {
    const item = styleItems[action.item];
    style.owned = { ...style.owned, [action.item]: { year: life.year, paid: fee } };
    postTransaction(life, `Bought ${item.name}`, -fee, 'personal');
    return null;
  }
  life.character.appearance = updateAppearance(life, action);
  if (action.change === 'salon') {
    style.services = { ...style.services, [action.service]: life.year };
    if (action.service === 'treatment') style.treatmentSupport = salonProviders[action.provider].treatmentSupport;
    const service = salonServices[action.service];
    const detail = action.option ? `${service.title} · ${action.option}` : service.title;
    if (action.service === 'haircut' || action.service === 'color' || action.service === 'beard') {
      logStyle(life, action.service === 'beard' ? 'facial-hair' : 'hairstyle', detail);
    }
    const option = spaChoices(action.service).find(({ label }) => label === action.option);
    const result = option?.result ?? (action.option ? 'I reviewed the result in the mirror.' : salonResults[action.service]);
    const stat = action.service === 'massage' ? 'stress' : 'looks';
    const before = life.character.attributes[stat];
    const notice = recordNotice(life, 'life', 'Salon Visit', `${detail} at ${venueFor(life.character.city, 'salon').name}. ${result}`, { ...option?.effects, bank: -fee }, 'personal');
    if (option) notice.meter = resultMeter(stat === 'stress' ? 'Stress' : 'Looks', before, life.character.attributes[stat]);
  } else if (action.change === 'tattoo' || action.change === 'piercing') {
    const catalog = action.change === 'tattoo' ? tattoos : piercings;
    const name = Object.entries(catalog).find(([id]) => id === action.design)?.[1].name;
    const detail = name ? `Selected ${name}` : `Removed ${action.change}`;
    let linked: string | undefined;
    if (npcRandom(life, `body-art:${action.change}`, life.year).next() < .035) {
      const condition = startIllness(life, bodyMedical, undefined, 'My body-art session needed clinical follow-up.', false);
      if (condition) linked = caseId(condition);
    }
    style.bodyArt = { year: life.year, ...(linked ? { caseId: linked } : {}) };
    logStyle(life, action.change, detail);
    recordNotice(life, 'life', linked ? 'Body Art Follow-up' : 'Body Art', `${detail}.${linked ? ' I can visit Doctors to review the symptoms.' :
      ' I took time to let the area settle.'}`, { bank: -fee }, 'personal');
  } else if (action.change === 'beard') logStyle(life, 'facial-hair', action.beard);
  else if (action.change === 'outfit') logStyle(life, 'style', basicOutfitLabels(life.character)[action.index]!);
  else if (action.slot === 'outfit') logStyle(life, 'style', action.item ? styleItems[action.item].name : 'Returned to a basic outfit');
  return null;
}

export function advancePersonalStyle(life: Life) {
  const { character } = life;
  if (character.causeOfDeath) return;
  const style = life.personalCare?.style;
  const previous = character.appearance;
  if (previous.makeup || previous.aging === undefined && character.age >= 40) {
    const appearance = { ...previous };
    delete appearance.makeup;
    if (character.age >= 40) appearance.aging ??= agingProfile(life.seed, playerPatient);
    character.appearance = appearance;
  }
  if (!character.appearance.dyed && character.age === 47 + (character.appearance.aging ?? 0)) {
    logStyle(life, 'hairstyle', 'First silver strands');
  }
  if (!style?.routines || style.lastYear === life.year) return;
  const routines = { ...style.routines };
  const children = Object.values(life.social.children).filter(({ supportEnded, atHome }) => !supportEnded && atHome !== false).length;
  const lifestyle = life.lifestyle;
  const { health, stress, discipline } = character.attributes;
  const fixed = 61 + (discipline - 50) * .24 + ((lifestyle?.sleep ?? 58) - 55) * .15 -
    Math.max(0, stress - 50) * .18 - Math.max(0, 55 - health) * .25 - Math.min(8, children * 2) -
    (character.bank < 250 ? 5 : 0) - ((life.career.current?.hours ?? 0) >= 42 ? 5 : 0) -
    (character.age < 9 ? 5 : 0) - (life.finance.arrears.housing > 0 && life.property.residence === 'rent' ? 4 : 0);
  for (const habit of Object.keys(routines) as CareHabit[]) {
    const routine = routines[habit]!;
    const rng = npcRandom(life, `care-routine:${habit}`, life.year);
    const target = fixed + rng.integer(-8, 8) + (routine.option === 1 ? 5 : 0) +
      (habit === 'hair' && style.services?.treatment === life.year - 1 ? style.treatmentSupport ?? 0 : 0);
    const step = Math.max(-8, Math.min(9, Math.round((target - routine.consistency) * .30)));
    routines[habit] = { ...routine, consistency: Math.max(0, Math.min(100, routine.consistency + step)) };
  }
  personalCareState(life).style = { ...style, lastYear: life.year, routines };
  const careComfort = Math.max(routines.hygiene?.consistency ?? 0, routines.grooming?.consistency ?? 0);
  if (careComfort >= 72 && stress >= 45) character.attributes.stress = clamp(stress - 1);
}

export function finishStyleOnDeath(life: Life) {
  if (life.character.appearance.makeup) {
    const app = { ...life.character.appearance };
    delete app.makeup;
    life.character.appearance = app;
  }
}

export function careRiskFactor(life: Life, illness: IllnessId) {
  const habit = illness === 'cavity' || illness === 'gum-condition' ? 'oral' : illness === 'dermatitis' ? 'skin' : undefined;
  if (!habit) return 1;
  const consistency = life.personalCare?.style?.routines?.[habit]?.consistency ?? 0;
  return 1 - Math.max(0, consistency - 35) * .002;
}

export function styleRecoveryIssue(life: Life, effort: number) {
  if (effort >= 12 && life.personalCare?.style?.bodyArt?.year === life.year) return 'Choose a lighter session while body art settles.';
  return cosmeticRecoveryIssue(life, effort);
}

export function contextualStyle(life: Life, context: 'interview' | 'date', person?: Contact) {
  const item = life.character.appearance.wear?.outfit;
  if (!item) return 0;
  const group = styleItems[item].group;
  if (context === 'interview') return group === 'Formal' || group === 'Workwear' ? 1 : 0;
  const styles = ['Casual', 'Formal', 'Sportswear', 'Streetwear', 'Workwear', 'Occasion', 'Premium'] as const;
  return person && group === npcRandom(life, `style-preference:${person.id}`).pick(styles) ? 2 : 0;
}

export function progressNpcStyle(life: Life, person: Contact, profile: NpcProfile) {
  if (!person.alive) return;
  let appearance = person.appearance;
  if (person.age >= 40 && appearance.aging === undefined) {
    appearance = { ...appearance, aging: agingProfile(life.seed, person.id) };
  }
  const random = npcRandom(life, `npc-style:${person.id}`, life.year);
  if (person.age >= 6 && random.next() < .06 + profile.traits.sociability / 950) {
    const hair = random.next();
    const outfit = random.next();
    let beard: Appearance['beard'];
    if (person.gender === 'man' && person.age >= 17 && npcRandom(life, `facial-hair-preference:${person.id}`).next() < .45) {
      beard = random.pick(facialHairOptions);
    }
    const hat = profile.savings >= 450 && random.next() < .16 ? random.next() : undefined;
    if (person.gender === 'nonbinary') {
      const choices = proceduralGroomingChoices(person.age);
      appearance = { ...appearance, hair: choices[Math.floor(hair * choices.length)] ?? appearance.hair,
        outfit: npcBasicOutfit(person, appearance, outfit) };
      if (hat !== undefined && !appearance.wear?.hat && (!appearance.accessories?.hat || appearance.accessories.hat === 'None')) {
        const hats = ['None', 'Black Cap', 'White Cap'] as const;
        appearance.accessories = { ...(appearance.accessories ?? { hat: 'None', glasses: 'None' }), hat: hats[Math.floor(hat * hats.length)]! };
      }
    } else {
      appearance = npcCatalogGrooming(person, appearance, { hair, outfit, beard, hat });
    }
  }
  if (life.illnesses.some((item) => item.patient === person.id && item.illness === 'vision-limitation' && item.status === 'managed') &&
    appearance.accessories?.glasses !== 'Prescription Frames') {
    appearance = { ...appearance, accessories: { hat: appearance.accessories?.hat ?? 'None', glasses: 'Prescription Frames' } };
  }
  person.appearance = appearance;
}
