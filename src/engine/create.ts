import { backgrounds, legacyCities, country, defaultBirthYear, firstBirthYear, genders, givenNames, lastBirthYear, surnames, talents, validTalents } from '../data/veyra.ts';
import { isSpecialTalent, specialTalentSpecs } from '../data/talents.ts';
import { birthLocation, countries, countryCities, countryOf, isCity, residenceLocation } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { culturalNames } from '../data/npcNames.ts';
import { seededRandom } from './random.ts';
import { academicStateAtBirth } from './academics.ts';
import { initialCareer } from './career.ts';
import { initialFinance } from './finance.ts';
import { initialProperty } from './property.ts';
import { newSocial, syncNpcs } from './npcs.ts';
import { grandparentsAtBirth, olderSiblingAtBirth } from './familyNetwork.ts';
import { familySurname, giveFamilyBirthSurname, validBirthSurname } from './familyNames.ts';
import { newSkills } from './skills.ts';
import { newWorld } from './world.ts';
import { createBirthRoyalty } from './royalty.ts';
import { royalTitleFor } from '../data/royalty.ts';
import { initialWealth } from './wealth.ts';
import { creationAppearance, mergeAppearance, validFace } from './appearance.ts';
import { founderGenetics, inheritPhysicalTraits } from './geneticInheritance.ts';
import { conditionInitialFamily } from './initialFamilyGenetics.ts';
import { generateNpcAppearanceV2 } from './npcAppearance.ts';
import { introductionsList, recordFirstMeeting } from './introductions.ts';
import { culturalIdentity } from './npcNames.ts';
import { fullName } from './personNames.ts';
import { record } from './journal.ts';
import { childhoodPetsAtBirth } from './petHousehold.ts';
import { maxLegacyYear } from './legacyTypes.ts';
import type { Gender, Life, Person, ProfileInput, Stat } from './types.ts';

const occupations = {
  'working-class': ['Baker', 'Transit operator', 'Warehouse clerk'],
  'middle-income': ['Bookkeeper', 'School administrator', 'Survey technician'],
  affluent: ['Architect', 'Research director', 'Clinic manager'],
} as const;
const legacyAptitude: Record<'academic' | 'athletic' | 'creative' | 'social', Stat> = {
  academic: 'smarts', athletic: 'athleticism', creative: 'creativity', social: 'charisma',
};

export function validateProfile(profile: ProfileInput, nameCity?: ProfileInput['city'], allowLegacyBirthYear = false) {
  if (!isCity(profile.city)) return 'Choose a city in your country.';
  const location = residenceLocation(profile.city);
  if (profile.country !== countries[location.countryId].name ||
    (profile.countryId !== undefined && profile.countryId !== location.countryId) ||
    (profile.cityId !== undefined && profile.cityId !== location.cityId)) return 'Choose a city in your country.';
  const allowsSingleName = (nameCity ? countryOf(nameCity) : location.countryId) === 'id';
  if (!validBirthSurname(profile.firstName.trim()) ||
    (!validBirthSurname(profile.lastName.trim()) && !(allowsSingleName && !profile.lastName.trim()))) {
    return allowsSingleName ? 'Enter a name with up to 28 letters in each field.' : 'Enter a first and last name with 1–28 letters each.';
  }
  const upperBirthYear = allowLegacyBirthYear ? maxLegacyYear : lastBirthYear;
  if (!Number.isInteger(profile.birthYear) || profile.birthYear < firstBirthYear || profile.birthYear > upperBirthYear) {
    return `Choose a birth year between ${firstBirthYear} and ${upperBirthYear}.`;
  }
  if (!genders.includes(profile.gender) || !backgrounds.includes(profile.background) || (profile.talent !== null && !validTalents.includes(profile.talent))) {
    return 'Choose valid options for your new life.';
  }
  if (profile.appearance !== undefined && !validFace(profile.appearance)) return 'Choose valid facial features and hair.';
  return null;
}

export function createLife(seed: number, profile?: ProfileInput, randomGenders: readonly [Gender, ...Gender[]] = genders,
  randomCountries?: readonly CountryId[]): Life {
  const random = seededRandom(seed);
  const gender = random.pick(randomGenders);
  const locationRandom = seededRandom((seed ^ 0x3ba73e39) >>> 0);
  const randomCountry = randomCountries?.length ? randomCountries[locationRandom.integer(0, randomCountries.length - 1)]! : 'veyra';
  const locations = randomCountries?.length ? countryCities(randomCountry) : undefined;
  const randomCity = locations ? locations[locationRandom.integer(0, locations.length - 1)] : undefined;
  const randomIdentity = !profile && randomCountry !== 'veyra' ? culturalIdentity(randomCountry, gender, locationRandom, randomCountry === 'id') : undefined;
  const input: ProfileInput = profile ?? {
    firstName: random.pick(givenNames[gender]),
    lastName: random.pick(surnames),
    gender,
    country,
    city: random.pick(legacyCities),
    background: random.pick(backgrounds),
    birthYear: defaultBirthYear,
    talent: random.next() < .60 ? random.pick(talents) : null,
    ...(randomCity && { city: randomCity, country: countries[randomCountry].name }),
    ...(randomIdentity && { firstName: randomIdentity.firstName, lastName: randomIdentity.lastName }),
  };
  const error = validateProfile(input);
  if (error) throw new Error(error);
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const region = countryOf(input.city);
  const localNameOrder = culturalNames[region].nameOrder;
  const nameOrder = randomIdentity ? randomIdentity.nameOrder : localNameOrder;
  const identity = birthLocation(input.city);
  const parents = [
    { id: 'parent-1', gender: 'woman', role: 'Mother' },
    { id: 'parent-2', gender: 'man', role: 'Father' },
  ] as const;
  const family: Person[] = parents.map((parent) => {
    const names = region === 'veyra' ? givenNames[parent.gender] : culturalNames[region][parent.gender];
    const given = names[random.integer(0, names.length - 1)]!;
    const surname = region === 'id' && lastName && parent.role === 'Mother' ?
      culturalIdentity(region, parent.gender, seededRandom((seed ^ 0x45a393bf) >>> 0)).lastName : lastName;
    const name = fullName(given, surname, localNameOrder);
    const age = random.integer(22, 40);
    const appearance = generateNpcAppearanceV2(seed, parent.id, { age, gender: parent.gender });
    return {
      id: parent.id, name, lastName: surname, ...(localNameOrder && { nameOrder: localNameOrder }), gender: parent.gender, age,
      appearance, genetics: founderGenetics(appearance),
      role: parent.role,
      occupation: random.pick(occupations[input.background]),
      ...residenceLocation(input.city), ...identity,
      health: random.integer(75, 98),
      alive: true,
      bond: {
        affection: random.integer(65, 90), trust: random.integer(65, 90),
        respect: random.integer(45, 65), compatibility: random.integer(35, 80),
        resentment: random.integer(0, 8), familiarity: 50,
      },
    };
  });
  const attributes = {
    health: random.integer(74, 96), happiness: random.integer(56, 82),
    smarts: random.integer(33, 65), looks: random.integer(34, 78),
    charisma: random.integer(32, 66), discipline: random.integer(34, 67),
    athleticism: random.integer(31, 64), creativity: random.integer(32, 66),
    stress: random.integer(5, 15), energy: 100, reputation: 0,
  };
  if (input.talent) {
    if (isSpecialTalent(input.talent)) {
      const boost = specialTalentSpecs[input.talent].startingBoost;
      for (const [stat, delta] of Object.entries(boost) as [Stat, number][]) {
        attributes[stat] = Math.min(100, attributes[stat] + delta);
      }
    } else {
      const key = legacyAptitude[input.talent];
      attributes[key] = Math.min(100, attributes[key] + 12);
    }
  }
  if (input.background === 'affluent') attributes.smarts += 4;
  if (input.background === 'working-class') attributes.discipline += 4;
  const personality = random.pick(['curious', 'steady', 'outgoing', 'thoughtful'] as const);
  const birthParents = seededRandom((seed ^ 0x314b86a7) >>> 0).next() < .08 ? [family[(seed >>> 4) & 1]!] : family;
  const custom = input.appearance && mergeAppearance(creationAppearance, input.appearance);
  if (custom) conditionInitialFamily(seed, 'self', founderGenetics(custom), birthParents);
  const inherited = custom ? undefined : inheritPhysicalTraits(seed, 'self', birthParents, input.gender);
  const appearance = custom ?? generateNpcAppearanceV2(seed, 'player', { age: 0, gender: input.gender }, inherited?.physical);
  const genetics = inherited?.genetics ?? founderGenetics(appearance, 'customized', birthParents.map(({ id }) => id));
  const { royalty: birthRoyalty, ...profileCore } = input;
  const life: Life = {
    version: 11,
    seed: seed >>> 0,
    random: random.state,
    character: { ...profileCore, ...residenceLocation(input.city), ...identity, ...(nameOrder && { nameOrder }), birthSurname: lastName, appearance, genetics, firstName, lastName, age: 0, attributes, bank: 0,
      personality, education: 'early', causeOfDeath: null },
    year: input.birthYear,
    family: birthParents,
    schoolContacts: [],
    communityFriends: [],
    social: newSocial({ family: birthParents }),
    property: initialProperty(),
    academic: academicStateAtBirth(),
    career: initialCareer(),
    finance: initialFinance(),
    skills: newSkills(),
    world: newWorld(seed, input.birthYear, false, region),
    wealth: initialWealth(),
    pets: { records: [] },
    justice: { incidents: [], cases: [] },
    prison: { records: [] },
    livingLaw: { npcCases: [], victims: [], npcLosses: [], civil: [], contact: [], parole: [], relief: [], childPlacement: {} },
    journal: [{ age: 0, category: 'life', text: `I was born in ${input.city}, ${input.country}.`, changes: {} }],
    seen: [],
    pending: null,
    notices: [],
    illnesses: [],
    scheduled: [],
    usedActions: [],
    transactions: [],
  };
  for (const parent of birthParents) {
    const maternalSurname = region !== 'id' && lastName && parent.role === 'Mother' && birthParents.length === 2
      ? familySurname(life, 'maternal', [lastName]) : undefined;
    giveFamilyBirthSurname(life, parent, (localNameOrder ? maternalSurname : undefined) ?? parent.lastName ?? lastName);
    if (maternalSurname) parent.birthSurname = maternalSurname;
    recordFirstMeeting(life, parent, 'At birth');
  }
  syncNpcs(life);
  olderSiblingAtBirth(life);
  grandparentsAtBirth(life);
  const [parent] = birthParents;
  if (birthParents.length > 1) record(life, 'family', `My parents are ${introductionsList(birthParents)}.`);
  else if (parent) record(life, 'family', parent.role === 'Father' ?
    `My father, ${parent.name}, is raising me on his own.` : `My mother, ${parent.name}, is raising me on her own.`);
  const siblings = life.social.people.filter(({ role }) => role === 'Sibling');
  const grandparents = life.social.people.filter(({ role }) => role === 'Grandparent');
  const relatives = [
    siblings.length ? `I have ${siblings.length === 1 ? 'an older sibling' : 'older siblings'}, ${introductionsList(siblings)}.` : '',
    grandparents.length ? `My family also includes ${grandparents.length === 1 ? 'my grandparent' : 'my grandparents'}, ${introductionsList(grandparents)}.` : '',
  ].filter(Boolean).join(' ');
  if (relatives) record(life, 'family', relatives);
  childhoodPetsAtBirth(life);
  if (birthRoyalty) {
    life.royalty = createBirthRoyalty(life, birthRoyalty);
    const title = royalTitleFor(life.royalty.country, birthRoyalty, life.character.gender);
    record(life, 'family', `I was born into ${life.royalty.houseName} as ${title}.`);
  }
  return life;
}
