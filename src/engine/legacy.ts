import { countries, countryOf, birthLocation, residenceLocation } from '../data/geography.ts';
import { isSpecialTalent, specialTalents, specialTalentSpecs } from '../data/talents.ts';
import type { CountryId } from '../data/geography.ts';
import { jobById } from '../data/jobs.ts';
import { culturalNames } from '../data/npcNames.ts';
import { sportsOrganization } from '../data/professionalSports.ts';
import { assetById } from '../data/shops.ts';
import { academicStateAtBirth, educationStatus, migrateAcademics } from './academics.ts';
import { initialCareer } from './career.ts';
import { recordNotice } from './eventNotices.ts';
import { initialFinance } from './finance.ts';
import { founderGenetics } from './geneticInheritance.ts';
import { partnerAssetShare } from './household.ts';
import { postTransaction, record } from './journal.ts';
import { familyRelation } from './kinship.ts';
import { initialProperty, makeOwnership, movingAge, ownedAssets, currentAssetValue } from './property.ts';
import { newSocial, syncNpcs } from './npcs.ts';
import { characterName, fullName } from './personNames.ts';
import { seededRandom } from './random.ts';
import { findContact, isSchoolStage, createSchoolClass } from './school.ts';
import { newSkills } from './skills.ts';
import { estate, initialWealth } from './wealth.ts';
import { activeCompany, inheritCompanyForHeir, playerBusinessEquity } from './business.ts';
import type { Company } from './businessTypes.ts';
import { activeFameTrack } from './fame.ts';
import { fameTierLabel, fameTrackCatalog } from '../data/fame.ts';
import { activeCombatCareer, combatRecordText } from './combat.ts';
import { disciplineSpecs } from '../data/combat.ts';
import { newWorld } from './world.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { validBirthSurname } from './familyNames.ts';
import { money } from '../i18n/en.ts';
import type {
  Background, Contact, Education, Life, Person, Stat,
} from './types.ts';
import type { SocialPerson } from './socialTypes.ts';
import type { OwnedAsset } from './property.ts';
import type {
  EstateWill, GenerationRecord, InheritanceReceipt, LegacyAction, LegacyState, WillMode,
} from './legacyTypes.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export const estateTaxBrackets = {
  exemptThreshold: 2_500_000, // $25,000 (calibrated to Mortal's compressed currency scale)
  midThreshold: 10_000_000, // $100,000
  midRate: 0.10,
  highRate: 0.18,
} as const;

export type EligibleHeir = {
  id: string;
  person: SocialPerson;
  relation: 'Child' | 'Grandchild';
  age: number;
  city: SocialPerson['city'];
  countryId: CountryId;
  education: string;
  designated: boolean;
};

export type EstateDistribution = {
  mode: WillMode;
  effectiveMode: WillMode;
  grossLiquid: number;
  grossPhysical: number;
  grossEstate: number;
  liabilitiesSettled: number;
  netTaxableEstate: number;
  estateTax: number;
  netEstateAfterTax: number;
  beneficiaryCount: number;
  sharePercent: number;
  transferableAssets: OwnedAsset[];
  inheritedCompany?: Company;
  liquidatedAssetsValue: number;
  netCash: number;
  totalValueToHeir: number;
};

export function calculateEstateTax(netTaxableEstate: number): number {
  if (netTaxableEstate <= estateTaxBrackets.exemptThreshold) return 0;
  const midPortion = Math.min(netTaxableEstate, estateTaxBrackets.midThreshold) - estateTaxBrackets.exemptThreshold;
  const highPortion = Math.max(0, netTaxableEstate - estateTaxBrackets.midThreshold);
  return Math.round(midPortion * estateTaxBrackets.midRate + highPortion * estateTaxBrackets.highRate);
}

export function dynastyFamilyName(life: Life): string {
  if (life.legacy?.familyName) return life.legacy.familyName;
  const surname = (life.character.lastName || life.character.birthSurname || life.character.firstName).trim();
  return surname || 'Legacy';
}

export function legacyInfo(life: Life): LegacyState {
  if (life.legacy) return life.legacy;
  return {
    dynastyId: `dynasty-${life.seed.toString(36)}-${life.character.birthYear}`,
    familyName: dynastyFamilyName(life),
    generation: 1,
    ancestors: [],
  };
}

export function ensureLegacy(life: Life): LegacyState {
  if (!life.legacy) life.legacy = legacyInfo(life);
  return life.legacy;
}

export function cloneLegacy(state: LegacyState): LegacyState {
  return {
    ...state,
    ...(state.will ? { will: { ...state.will } } : {}),
    ancestors: state.ancestors.map((item) => ({ ...item })),
    ...(state.received ? { received: { ...state.received } } : {}),
    ...(state.continuedTo ? { continuedTo: { ...state.continuedTo } } : {}),
  };
}

export function eligibleHeirs(life: Life): EligibleHeir[] {
  const designatedId = life.legacy?.will?.mode === 'sole-heir' ? life.legacy.will.heirId : undefined;
  const children: EligibleHeir[] = [];
  const grandchildren: EligibleHeir[] = [];
  for (const person of life.social.people) {
    if (!person.alive) continue;
    const relation = familyRelation(life, person.id);
    if (relation !== 'child' && relation !== 'grandchild') continue;
    const profile = life.social.profiles[person.id];
    const item: EligibleHeir = {
      id: person.id,
      person,
      relation: relation === 'child' ? 'Child' : 'Grandchild',
      age: person.age,
      city: person.city,
      countryId: countryOf(person.city),
      education: profile?.education ?? (person.age < 5 ? 'Early childhood' : person.age < 18 ? 'School' : 'High school'),
      designated: person.id === designatedId,
    };
    if (relation === 'child') children.push(item);
    else grandchildren.push(item);
  }
  const byAge = (a: EligibleHeir, b: EligibleHeir) => b.age - a.age || a.person.name.localeCompare(b.person.name);
  return [...children.sort(byAge), ...grandchildren.sort(byAge)];
}

export function willIssue(life: Life, action: LegacyAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.character.age < 18) return 'You must be at least 18 to write or update a will.';
  if (action.mode === 'sole-heir') {
    if (!action.heirId) return 'Choose an heir for your will.';
    const heirs = eligibleHeirs(life);
    if (!heirs.some((heir) => heir.id === action.heirId)) return 'Select a living child or grandchild as your sole heir.';
  }
  return null;
}

export function updateWill(life: Life, action: LegacyAction): string | null {
  const issue = willIssue(life, action);
  if (issue) return issue;
  const state = ensureLegacy(life);
  const nextWill: EstateWill = action.mode === 'sole-heir'
    ? { mode: 'sole-heir', heirId: action.heirId, updatedYear: life.year }
    : { mode: action.mode, updatedYear: life.year };
  state.will = nextWill;
  const heirName = action.mode === 'sole-heir' && action.heirId ? findContact(life, action.heirId)?.name : undefined;
  const text = action.mode === 'charity'
    ? 'I updated my will to donate my remaining estate to charity.'
    : action.mode === 'sole-heir' && heirName
      ? `I updated my will naming ${heirName} as my sole heir.`
      : 'I updated my will to divide my estate equally among my heirs.';
  recordNotice(life, 'finance', 'Will Updated', text);
  return null;
}

export function estateDistribution(life: Life, selectedHeirId?: string): EstateDistribution {
  const wealth = estate(life);
  const grossLiquid = wealth.liquid;
  const businessEquity = wealth.business ?? 0;
  const grossPhysical = wealth.property + wealth.vehicles + businessEquity;
  const grossEstate = grossLiquid + grossPhysical;
  const liabilitiesSettled = wealth.liabilities;
  const netTaxableEstate = Math.max(0, grossEstate - liabilitiesSettled);
  const estateTax = calculateEstateTax(netTaxableEstate);
  const netEstateAfterTax = Math.max(0, netTaxableEstate - estateTax);

  const heirs = eligibleHeirs(life);
  const livingChildren = heirs.filter((item) => item.relation === 'Child');
  const defaultBeneficiaries = livingChildren.length > 0 ? livingChildren : heirs;
  const configuredMode: WillMode = life.legacy?.will?.mode ?? 'equal';
  const designatedHeir = configuredMode === 'sole-heir'
    ? heirs.find((item) => item.id === life.legacy?.will?.heirId)
    : undefined;
  const effectiveMode: WillMode = configuredMode === 'sole-heir' && !designatedHeir ? 'equal' : configuredMode;
  const targetHeir = selectedHeirId ? heirs.find((item) => item.id === selectedHeirId) : designatedHeir ?? defaultBeneficiaries[0];

  if (effectiveMode === 'charity' || !targetHeir) {
    return {
      mode: configuredMode,
      effectiveMode,
      grossLiquid,
      grossPhysical,
      grossEstate,
      liabilitiesSettled,
      netTaxableEstate,
      estateTax,
      netEstateAfterTax,
      beneficiaryCount: effectiveMode === 'charity' ? 0 : defaultBeneficiaries.length,
      sharePercent: 0,
      transferableAssets: [],
      liquidatedAssetsValue: grossPhysical,
      netCash: 0,
      totalValueToHeir: 0,
    };
  }

  let beneficiaryCount = defaultBeneficiaries.length;
  let heirFraction = 0;
  if (effectiveMode === 'sole-heir') {
    beneficiaryCount = 1;
    heirFraction = designatedHeir?.id === targetHeir.id ? 1 : 0;
  } else {
    const inPool = defaultBeneficiaries.some((item) => item.id === targetHeir.id);
    beneficiaryCount = Math.max(1, defaultBeneficiaries.length);
    heirFraction = inPool ? 1 / beneficiaryCount : 0;
  }

  const sharePercent = Math.round(heirFraction * 100);
  const totalValueToHeir = Math.floor(netEstateAfterTax * heirFraction);
  const activeOwned = ownedAssets(life);

  // Only assets in the heir's country can transfer directly as OwnedAssets (cross-border assets are liquidated into cash).
  const transferableAssets: OwnedAsset[] = [];
  let transferredPhysicalValue = 0;
  let inheritedCompany: Company | undefined;
  const parentCompany = activeCompany(life);
  if (heirFraction > 0 && parentCompany && targetHeir.age >= 18 && parentCompany.country === targetHeir.countryId) {
    const equity = playerBusinessEquity(life);
    if (equity <= totalValueToHeir || (effectiveMode === 'sole-heir' && liabilitiesSettled + estateTax <= grossLiquid)) {
      inheritedCompany = parentCompany;
      transferredPhysicalValue += equity;
    }
  }
  if (heirFraction > 0) {
    // Prioritize the player's current residence, then houses, then vehicles in the heir's country, without exceeding totalValueToHeir.
    const sorted = [...activeOwned].sort((a, b) => {
      const aRes = a.ownershipId === life.property.residence ? 1 : 0;
      const bRes = b.ownershipId === life.property.residence ? 1 : 0;
      if (aRes !== bRes) return bRes - aRes;
      const aHome = assetById.get(a.id)?.kind === 'houses' ? 1 : 0;
      const bHome = assetById.get(b.id)?.kind === 'houses' ? 1 : 0;
      return bHome - aHome || currentAssetValue(life, b) - currentAssetValue(life, a);
    });
    const usedIds = new Set<string>();
    for (const asset of sorted) {
      if (countryOf(asset.city) !== targetHeir.countryId || usedIds.has(asset.id)) continue;
      const gross = currentAssetValue(life, asset);
      const playerShare = gross - partnerAssetShare(life, asset.ownershipId, gross);
      if (transferredPhysicalValue + playerShare <= totalValueToHeir || (effectiveMode === 'sole-heir' && liabilitiesSettled + estateTax <= grossLiquid)) {
        transferableAssets.push(asset);
        transferredPhysicalValue += playerShare;
        usedIds.add(asset.id);
      }
    }
  }

  const liquidatedAssetsValue = Math.max(0, grossPhysical - transferredPhysicalValue);
  const netCash = Math.max(0, totalValueToHeir - transferredPhysicalValue);

  return {
    mode: configuredMode,
    effectiveMode,
    grossLiquid,
    grossPhysical,
    grossEstate,
    liabilitiesSettled,
    netTaxableEstate,
    estateTax,
    netEstateAfterTax,
    beneficiaryCount,
    sharePercent,
    transferableAssets,
    ...(inheritedCompany ? { inheritedCompany } : {}),
    liquidatedAssetsValue,
    netCash,
    totalValueToHeir,
  };
}

function summarizeCareerLabel(life: Life): string {
  const company = activeCompany(life);
  if (company) return `CEO of ${company.name}`;
  const fameTrack = activeFameTrack(life);
  if (fameTrack && life.fame) return `${fameTierLabel(life.fame.fame)} · ${fameTrackCatalog[fameTrack].name}`;
  const combat = activeCombatCareer(life) ?? life.combat;
  if (combat) {
    const disc = disciplineSpecs[combat.discipline];
    return `${combat.hallOfFame ? 'Hall of Fame ' : ''}${disc.shortName} Fighter (${combatRecordText(combat)})`;
  }
  const sport = currentSportsContract(life);
  if (sport) {
    const orgName = sportsOrganization(sport.organization)?.name ?? sport.organization;
    return `${sport.sport === 'football' ? 'Pro Football' : 'Pro Basketball'} (${orgName})`;
  }
  if (life.career.current) return jobById.get(life.career.current.jobId)?.title ?? 'Employed';
  const last = life.career.history.at(-1);
  if (last) return jobById.get(last.jobId)?.title ?? 'Former employee';
  return life.career.retiredYear !== null ? 'Retired' : 'No formal career';
}

export function buildGenerationRecord(parentLife: Life, heirName: string | undefined, distribution: EstateDistribution): GenerationRecord {
  const info = legacyInfo(parentLife);
  const childrenCount = parentLife.social.people.filter((person) => familyRelation(parentLife, person.id) === 'child').length;
  return {
    generation: info.generation,
    name: characterName(parentLife.character),
    birthYear: parentLife.character.birthYear,
    deathYear: parentLife.year,
    age: parentLife.character.age,
    causeOfDeath: parentLife.character.causeOfDeath ?? 'Natural causes',
    city: parentLife.character.city,
    country: parentLife.character.country,
    countryId: countryOf(parentLife.character.city),
    education: educationStatus(parentLife),
    career: summarizeCareerLabel(parentLife),
    netWorth: estate(parentLife).total,
    estateTransferred: distribution.totalValueToHeir,
    estateTax: distribution.estateTax,
    inheritedAssets: distribution.transferableAssets.length,
    childrenCount,
    ...(heirName ? { heirName } : {}),
  };
}

function splitNameParts(person: Pick<Person, 'name' | 'lastName' | 'nameOrder'>, countryId: CountryId) {
  const last = (person.lastName ?? '').trim();
  const full = person.name.trim();
  if (!last) {
    if (countryId === 'id') return { firstName: full.slice(0, 28), lastName: '' };
    const parts = full.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return { firstName: parts[0]!.slice(0, 28), lastName: parts.slice(1).join(' ').slice(0, 28) };
    return { firstName: full.slice(0, 28), lastName: 'Legacy' };
  }
  if (person.nameOrder === 'family-first' && full.startsWith(`${last} `)) {
    return { firstName: full.slice(last.length + 1).trim().slice(0, 28) || 'Alex', lastName: last.slice(0, 28) };
  }
  if (full.endsWith(` ${last}`)) {
    return { firstName: full.slice(0, full.length - last.length - 1).trim().slice(0, 28) || 'Alex', lastName: last.slice(0, 28) };
  }
  return { firstName: full.split(/\s+/)[0]?.slice(0, 28) || 'Alex', lastName: last.slice(0, 28) };
}

function sanitizeBirthSurname(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return validBirthSurname(trimmed) ? trimmed : undefined;
}

function sanitizePersonName(person: { name: string; lastName?: string; nameOrder?: 'family-first' }) {
  const last = person.lastName?.trim();
  if (!last) return { name: person.name, lastName: undefined, nameOrder: undefined };
  if (person.nameOrder === 'family-first') {
    if (person.name.startsWith(`${last} `)) return { name: person.name, lastName: last, nameOrder: 'family-first' as const };
    return { name: fullName(person.name, last, 'family-first'), lastName: last, nameOrder: 'family-first' as const };
  }
  if (person.name.endsWith(` ${last}`)) return { name: person.name, lastName: last, nameOrder: undefined };
  return { name: `${person.name} ${last}`.trim(), lastName: last, nameOrder: undefined };
}

function educationStageForAge(age: number): Education {
  if (age < 5) return 'early';
  if (age < 11) return 'primary';
  if (age < 14) return 'secondary';
  if (age < 18) return 'high';
  return 'completed';
}

function backgroundForEstate(netWorth: number): Background {
  if (netWorth >= 50_000_000) return 'affluent';
  if (netWorth >= 10_000_000) return 'middle-income';
  return 'working-class';
}

function sanitizeGenetics(
  genetics: Person['genetics'],
  idMap?: ReadonlyMap<string, string>,
  validIds?: ReadonlySet<string>,
  selfId?: string,
) {
  if (!genetics) return undefined;
  const { biologicalParents, ...rest } = genetics;
  if (!biologicalParents?.length || !idMap || !validIds) {
    return { ...rest };
  }
  const mapped = biologicalParents
    .map((oldId) => idMap.get(oldId))
    .filter((newId): newId is string => !!newId && newId !== selfId && validIds.has(newId));
  return mapped.length ? { ...rest, biologicalParents: [...new Set(mapped)] } : { ...rest };
}

function makeParentPerson(
  id: string,
  role: 'Mother' | 'Father',
  source: Pick<Person, 'name' | 'lastName' | 'nameOrder' | 'birthSurname' | 'birthCity' | 'nationality' | 'gender' | 'appearance' | 'genetics' | 'age' | 'occupation' | 'city' | 'health' | 'alive' | 'bond'>,
): Person {
  const naming = sanitizePersonName(source);
  const birthSurname = sanitizeBirthSurname(source.birthSurname);
  const birth = source.birthCity ? birthLocation(source.birthCity) : birthLocation(source.city);
  return {
    id,
    role,
    name: naming.name,
    ...(naming.lastName ? { lastName: naming.lastName } : {}),
    ...(naming.nameOrder ? { nameOrder: naming.nameOrder } : {}),
    ...(birthSurname ? { birthSurname } : {}),
    gender: source.gender,
    appearance: { ...source.appearance },
    ...(source.genetics ? { genetics: sanitizeGenetics(source.genetics) } : {}),
    age: clampRange(source.age, 0, 115),
    occupation: source.occupation || 'Resident',
    ...residenceLocation(source.city),
    ...birth,
    nationality: source.nationality ?? birth.nationality,
    health: clampRange(source.health, 0, 100),
    alive: source.alive,
    bond: {
      affection: clampRange(source.bond.affection, 0, 100),
      trust: clampRange(source.bond.trust, 0, 100),
      respect: clampRange(source.bond.respect, 0, 100),
      compatibility: clampRange(source.bond.compatibility, 0, 100),
      resentment: clampRange(source.bond.resentment, 0, 100),
      familiarity: clampRange(source.bond.familiarity, 0, 100),
    },
  };
}

export function createDescendantLife(parentLife: Life, heirId: string, seed: number): Life {
  if (!parentLife.character.causeOfDeath) {
    throw new Error('Finish the current life before continuing as an heir.');
  }
  const heirs = eligibleHeirs(parentLife);
  const heirEntry = heirs.find((item) => item.id === heirId);
  if (!heirEntry) {
    throw new Error('Choose a living child or grandchild to continue your legacy.');
  }

  const heir = heirEntry.person;
  const heirProfile = parentLife.social.profiles[heir.id];
  const heirChildRecord = parentLife.social.children[heir.id];
  const random = seededRandom(seed >>> 0);
  const currentYear = parentLife.year;
  const birthYear = heirProfile?.born ?? (currentYear - heir.age);
  const age = clampRange(currentYear - birthYear, 0, 115);
  const city = heir.city;
  const countryId = countryOf(city);
  const countryName = countries[countryId].name;
  const birthCity = heir.birthCity ?? city;
  const birth = birthLocation(birthCity);
  const localNameOrder = heir.nameOrder ?? culturalNames[countryId].nameOrder;
  const { firstName, lastName } = splitNameParts(heir, countryId);
  const birthSurname = sanitizeBirthSurname(heir.birthSurname ?? lastName) ?? (countryId === 'id' ? '' : lastName);

  const distribution = estateDistribution(parentLife, heir.id);
  const parentNetWorth = estate(parentLife).total;
  const background = backgroundForEstate(parentNetWorth);
  const prevInfo = legacyInfo(parentLife);
  const prevName = characterName(parentLife.character);
  const prevOccupation = summarizeCareerLabel(parentLife);

  // Build parent(s) in `family` (`Mother` / `Father`)
  const family: Person[] = [];
  const socialPeople: SocialPerson[] = [];
  const parentMap: Record<string, string[]> = {};
  const idMap = new Map<string, string>(); // parentLife person id -> new life person id

  const deceasedPlayerAsPerson = (id: string, role: 'Mother' | 'Father'): Person =>
    makeParentPerson(id, role, {
      name: prevName,
      lastName: parentLife.character.lastName || undefined,
      nameOrder: parentLife.character.nameOrder,
      birthSurname: parentLife.character.birthSurname,
      birthCity: parentLife.character.birthCity,
      nationality: parentLife.character.nationality,
      gender: parentLife.character.gender,
      appearance: parentLife.character.appearance,
      genetics: parentLife.character.genetics,
      age: parentLife.character.age,
      occupation: prevOccupation,
      city: parentLife.character.city,
      health: 0,
      alive: false,
      bond: heir.bond,
    });

  const heirParentsInOld = parentLife.social.parents[heir.id] ?? [];
  if (heirEntry.relation === 'Child') {
    const playerRole: 'Mother' | 'Father' = parentLife.character.gender === 'woman' ? 'Mother' : 'Father';
    family.push(deceasedPlayerAsPerson('parent-1', playerRole));
    idMap.set('self', 'parent-1');

    const otherParentId = heirParentsInOld.find((id) => id !== 'self');
    const otherParent = otherParentId ? findContact(parentLife, otherParentId) : undefined;
    if (otherParent) {
      const otherRole: 'Mother' | 'Father' = otherParent.gender === 'woman' ? 'Mother' : 'Father';
      family.push(makeParentPerson('parent-2', otherRole, {
        ...otherParent,
        bond: {
          affection: clampRange(otherParent.bond.affection, 50, 95),
          trust: clampRange(otherParent.bond.trust, 50, 95),
          respect: clampRange(otherParent.bond.respect, 45, 90),
          compatibility: clampRange(otherParent.bond.compatibility, 40, 90),
          resentment: clampRange(otherParent.bond.resentment, 0, 25),
          familiarity: Math.max(60, otherParent.bond.familiarity),
        },
      }));
      idMap.set(otherParent.id, 'parent-2');
    }
  } else {
    // Grandchild: use grandchild's actual parents as `family`, and deceased player as `Grandparent`
    let seq = 1;
    for (const oldParentId of heirParentsInOld) {
      const contact = findContact(parentLife, oldParentId);
      if (!contact) continue;
      const newId = `parent-${seq++}`;
      const role: 'Mother' | 'Father' = contact.gender === 'woman' ? 'Mother' : 'Father';
      family.push(makeParentPerson(newId, role, contact));
      idMap.set(contact.id, newId);
    }
    if (family.length === 0) {
      const fallbackRole: 'Mother' | 'Father' = parentLife.character.gender === 'woman' ? 'Mother' : 'Father';
      family.push(deceasedPlayerAsPerson('parent-1', fallbackRole));
      idMap.set('self', 'parent-1');
    } else {
      // Attach deceased player as grandparent to whichever parent was the player's child
      const childParentOldId = heirParentsInOld.find((id) => (parentLife.social.parents[id] ?? []).includes('self'));
      const childParentNewId = childParentOldId ? idMap.get(childParentOldId) : undefined;
      if (childParentNewId) {
        const gpId = 'npc-legacy-gp-1';
        const gpBase = deceasedPlayerAsPerson(gpId, 'Father');
        socialPeople.push({ ...gpBase, role: 'Grandparent', friend: true });
        parentMap[childParentNewId] = [gpId];
        idMap.set('self', gpId);
      }
    }
  }

  parentMap.self = family.map((person) => person.id);

  // Carry over siblings (people who share a parent with `heir` in parentLife)
  let siblingSeq = 1;
  for (const person of parentLife.social.people) {
    if (person.id === heir.id) continue;
    const theirParents = parentLife.social.parents[person.id] ?? [];
    const mappedParents = theirParents.map((oldId) => idMap.get(oldId)).filter((id): id is string => !!id);
    if (mappedParents.length > 0 && mappedParents.some((id) => parentMap.self!.includes(id))) {
      const sibId = `npc-legacy-sib-${siblingSeq++}`;
      const sibBase = makeParentPerson(sibId, 'Father', person);
      socialPeople.push({ ...sibBase, role: 'Sibling', friend: true });
      parentMap[sibId] = mappedParents.slice(0, 2);
      idMap.set(person.id, sibId);
    }
  }

  // Carry over heir's active spouse/partner (if adult and alive)
  let spouseNewId: string | undefined;
  let spouseUnion: NonNullable<Life['social']['unions']>[number] | undefined;
  if (age >= 18) {
    const activeUnion = parentLife.social.unions?.find(
      (union) => !union.ended && union.people.includes(heir.id),
    );
    if (activeUnion) {
      const partnerOldId = activeUnion.people.find((id) => id !== heir.id);
      const partnerContact = partnerOldId ? findContact(parentLife, partnerOldId) : undefined;
      if (partnerContact && partnerContact.alive && partnerContact.age >= 18) {
        spouseNewId = 'npc-legacy-partner-1';
        spouseUnion = activeUnion;
        const pBase = makeParentPerson(spouseNewId, 'Father', partnerContact);
        socialPeople.push({ ...pBase, role: 'Acquaintance', friend: true });
        idMap.set(partnerContact.id, spouseNewId);
      }
    }
  }

  // Carry over heir's own children (if any)
  const heirChildrenRecords: Record<string, Life['social']['children'][string]> = {};
  let childSeq = 1;
  for (const person of parentLife.social.people) {
    if (person.id === heir.id) continue;
    const theirParents = parentLife.social.parents[person.id] ?? [];
    if (!theirParents.includes(heir.id)) continue;
    const childBorn = parentLife.social.profiles[person.id]?.born ?? (currentYear - person.age);
    if (childBorn - birthYear < 18) continue;
    const childId = `npc-legacy-child-${childSeq++}`;
    const cBase = makeParentPerson(childId, 'Father', person);
    // Find co-parent if mapped (or mark adopted if single parent so socialCodec invariant holds)
    const coParentOld = theirParents.find((id) => id !== heir.id);
    const coParentNew = coParentOld ? idMap.get(coParentOld) : undefined;
    const coParentBorn = coParentOld ? (parentLife.social.profiles[coParentOld]?.born ?? (currentYear - (findContact(parentLife, coParentOld)?.age ?? 25))) : undefined;
    const validCoParent = coParentNew && coParentBorn !== undefined && childBorn - coParentBorn >= 18 ? coParentNew : undefined;

    socialPeople.push({ ...cBase, role: 'Child', friend: true });
    parentMap[childId] = validCoParent ? ['self', validCoParent] : ['self'];
    heirChildrenRecords[childId] = {
      year: Math.max(birthYear, Math.min(currentYear, childBorn)),
      adopted: !validCoParent,
      wellbeing: clampRange(heirChildRecord?.wellbeing ?? 75, 40, 100),
      learning: clampRange(heirChildRecord?.learning ?? 70, 35, 100),
      confidence: clampRange(heirChildRecord?.confidence ?? 70, 35, 100),
      supportEnded: person.age >= 18,
      ...(person.age >= 18 ? { atHome: false } : {}),
    };
    idMap.set(person.id, childId);
  }

  // Derive heir attributes from NPC traits & upbringing
  const traits = heirProfile?.traits;
  const attributes: Record<Stat, number> = {
    health: clampRange(heir.health || 80, 45, 98),
    happiness: clampRange((heirChildRecord?.wellbeing ?? 65) * 0.6 + 20, 35, 90),
    smarts: clampRange((heirChildRecord?.learning ?? 55) * 0.55 + (traits?.ambition ?? 55) * 0.45, 30, 95),
    looks: clampRange(random.integer(45, 82), 35, 95),
    charisma: clampRange((traits?.sociability ?? 55) * 0.55 + (traits?.confidence ?? 55) * 0.45, 30, 95),
    discipline: clampRange(traits?.discipline ?? random.integer(42, 72), 30, 95),
    athleticism: clampRange(random.integer(40, 75), 30, 92),
    creativity: clampRange(random.integer(40, 76), 30, 92),
    stress: clampRange(random.integer(8, 22), 0, 45),
    energy: 100,
    reputation: clampRange(parentLife.character.attributes.reputation * 0.25, 0, 50),
  };

  const personalityPool = ['curious', 'steady', 'outgoing', 'thoughtful'] as const;
  const personality = traits
    ? (traits.sociability >= 70 ? 'outgoing' : traits.discipline >= 70 ? 'steady' : traits.empathy >= 70 ? 'thoughtful' : 'curious')
    : random.pick(personalityPool);

  const education = educationStageForAge(age);
  const appearance = { ...heir.appearance };
  idMap.set(heir.id, 'self');
  const presentIds = new Set<string>(['self', ...family.map((p) => p.id), ...socialPeople.map((p) => p.id)]);
  const genetics = heir.genetics
    ? sanitizeGenetics(heir.genetics, idMap, presentIds, 'self')!
    : founderGenetics(appearance, 'founder', heirChildRecord?.adopted ? undefined : family.map((p) => p.id));

  // Build inheritance receipt & dynasty state
  const generationRecord = buildGenerationRecord(parentLife, heir.name, distribution);
  const receipt: InheritanceReceipt = {
    fromName: prevName,
    fromGeneration: prevInfo.generation,
    year: currentYear,
    grossEstate: distribution.grossEstate,
    liabilitiesSettled: distribution.liabilitiesSettled,
    estateTax: distribution.estateTax,
    netCash: distribution.netCash,
    assetsInherited: distribution.transferableAssets.length,
    sharePercent: distribution.sharePercent,
  };

  const nextLegacy: LegacyState = {
    dynastyId: prevInfo.dynastyId,
    familyName: prevInfo.familyName,
    generation: prevInfo.generation + 1,
    ancestors: [...prevInfo.ancestors, generationRecord],
    received: receipt,
  };

  // Build inherited properties & vehicles
  const inheritedOwned: OwnedAsset[] = distribution.transferableAssets.map((asset, index) => {
    const fresh = makeOwnership({
      id: asset.id,
      year: currentYear,
      source: 'inheritance',
      city: asset.city,
      acquisition: null,
      giftedBy: prevName,
    }, index);
    return {
      ...fresh,
      condition: clampRange(asset.condition, 20, 100),
      improvements: clampRange(asset.improvements, 0, 3),
      reliability: fresh.reliability === null ? null : clampRange(asset.reliability ?? 85, 20, 100),
    };
  });

  const inheritedLocalHome = inheritedOwned.find(
    (item) => assetById.get(item.id)?.kind === 'houses' && item.city === city,
  );
  const residence = age >= movingAge
    ? (inheritedLocalHome?.ownershipId ?? 'rent')
    : 'family';

  const social = newSocial({ family });
  social.people = socialPeople;
  social.parents = parentMap;
  social.children = heirChildrenRecords;

  const inheritedTalent = parentLife.character.talent && random.next() < 0.55
    ? parentLife.character.talent
    : random.next() < 0.55
      ? random.pick(specialTalents)
      : null;
  if (inheritedTalent && isSpecialTalent(inheritedTalent)) {
    const boost = specialTalentSpecs[inheritedTalent].startingBoost;
    for (const [stat, delta] of Object.entries(boost) as [keyof typeof attributes, number][]) {
      attributes[stat] = clampRange(attributes[stat] + Math.round(delta * 0.75), 10, 100);
    }
  }

  const descendantLife: Life = {
    version: 11,
    seed: seed >>> 0,
    random: random.state,
    character: {
      firstName,
      lastName,
      ...(localNameOrder ? { nameOrder: localNameOrder } : {}),
      gender: heir.gender,
      country: countryName,
      ...residenceLocation(city),
      ...birth,
      nationality: heir.nationality ?? birth.nationality,
      birthSurname,
      background,
      birthYear,
      talent: inheritedTalent,
      appearance,
      genetics,
      age,
      attributes,
      bank: 0,
      education,
      personality,
      causeOfDeath: null,
    },
    year: currentYear,
    family,
    schoolContacts: [],
    communityFriends: [],
    social,
    property: { ...initialProperty(), residence, owned: inheritedOwned },
    academic: academicStateAtBirth(),
    career: initialCareer(),
    finance: initialFinance(),
    skills: newSkills(),
    world: newWorld(seed, currentYear, true, countryId),
    wealth: initialWealth(),
    pets: { records: [] },
    justice: { incidents: [], cases: [] },
    prison: { records: [] },
    livingLaw: { npcCases: [], victims: [], npcLosses: [], civil: [], contact: [], parole: [], relief: [], childPlacement: {} },
    legacy: nextLegacy,
    ...(distribution.inheritedCompany ? { business: { companies: [inheritCompanyForHeir(distribution.inheritedCompany, prevName, currentYear)] } } : {}),
    journal: [],
    seen: [],
    pending: null,
    notices: [],
    illnesses: [],
    scheduled: [],
    usedActions: [],
    transactions: [],
  };

  // Sync NPC profiles cleanly and preserve accurate birth years & first meetings
  syncNpcs(descendantLife);
  const allNewContacts: Contact[] = [...descendantLife.family, ...descendantLife.social.people];
  for (const person of allNewContacts) {
    const profile = descendantLife.social.profiles[person.id];
    if (!profile) continue;
    // Match exact birth year for deceased previous player (and other relatives)
    if (person.id === idMap.get('self')) {
      profile.born = parentLife.character.birthYear;
    } else {
      // Find matching old contact to preserve exact born year
      let oldId: string | undefined;
      for (const [k, v] of idMap.entries()) {
        if (v === person.id) { oldId = k; break; }
      }
      const oldBorn = oldId ? parentLife.social.profiles[oldId]?.born : undefined;
      if (oldBorn !== undefined) profile.born = oldBorn;
      else profile.born = currentYear - person.age;
    }
    const metYear = clampRange(Math.max(birthYear, profile.born), birthYear, currentYear);
    profile.met = metYear;
    profile.lastInteraction = currentYear;
    delete profile.unmet;
    profile.firstMeeting = {
      year: metYear,
      source: person.role === 'Acquaintance' ? 'Before taking over the family legacy' : 'Family lineage',
    };
    if (profile.friendsSince !== null) {
      profile.friendsSince = clampRange(profile.friendsSince, metYear, currentYear);
    }
  }

  // Add active Romance record for carried-over spouse/partner
  if (spouseNewId && spouseUnion) {
    const partnerProfile = descendantLife.social.profiles[spouseNewId];
    const minStart = Math.max(birthYear + 18, (partnerProfile?.born ?? birthYear) + 18);
    if (minStart <= currentYear) {
      const started = clampRange(spouseUnion.since, minStart, currentYear);
      const marriedYear = spouseUnion.married !== undefined ? clampRange(spouseUnion.married, started, currentYear) : null;
      descendantLife.social.romances.push({
        person: spouseNewId,
        status: marriedYear !== null ? 'married' : 'committed',
        started,
        engagement: marriedYear,
        wedding: marriedYear,
        ended: null,
        history: [{ year: marriedYear ?? started, text: marriedYear !== null ? 'We married before I took over the family legacy.' : 'We were together before I took over the family legacy.' }],
      });
    }
  }

  // Align academics to heir's age
  migrateAcademics(descendantLife);
  if (isSchoolStage(education) && descendantLife.academic.enrollment) {
    descendantLife.schoolContacts = createSchoolClass(descendantLife, education, true);
    syncNpcs(descendantLife);
    for (const sc of descendantLife.schoolContacts) {
      const profile = descendantLife.social.profiles[sc.id];
      if (profile) {
        profile.met = currentYear;
        profile.lastInteraction = currentYear;
        delete profile.unmet;
        profile.firstMeeting = { year: currentYear, source: 'School class' };
      }
    }
  }
  if (age >= 18) {
    descendantLife.academic.path = 'workforce';
  }

  // Settle opening finances (personal savings + inheritance) through ledger so bank & transactions reconcile cleanly
  const personalSavings = Math.max(0, Math.round(heirProfile?.savings ?? 0));
  if (personalSavings > 0) {
    postTransaction(descendantLife, 'Personal savings carried forward', personalSavings, 'other');
  }
  if (distribution.netCash > 0) {
    postTransaction(descendantLife, `Inheritance from ${prevName}`, distribution.netCash, 'inheritance');
  }

  // Opening journal entries for the new generation
  const genOrdinal = `Generation ${nextLegacy.generation}`;
  const relationLabel = heirEntry.relation === 'Child'
    ? (parentLife.character.gender === 'woman' ? 'mother' : 'father')
    : (parentLife.character.gender === 'woman' ? 'grandmother' : 'grandfather');
  record(
    descendantLife,
    'life',
    `Following the passing of my ${relationLabel}, ${prevName}, I stepped forward as ${genOrdinal} of the ${nextLegacy.familyName} family at age ${age} in ${city}, ${countryName}.`,
  );

  if (distribution.effectiveMode === 'charity') {
    record(
      descendantLife,
      'finance',
      `${prevName} left their estate to charity, so I am carrying the family name forward on my own terms.`,
    );
  } else if (distribution.netCash > 0 || inheritedOwned.length > 0 || distribution.inheritedCompany) {
    const parts: string[] = [];
    if (distribution.netCash > 0) parts.push(money(distribution.netCash));
    if (inheritedOwned.length > 0) parts.push(`${inheritedOwned.length} ${inheritedOwned.length === 1 ? 'asset' : 'assets'}`);
    if (distribution.inheritedCompany) parts.push(`control of ${distribution.inheritedCompany.name} as CEO`);
    const taxNote = distribution.estateTax > 0 ? ` after ${money(distribution.estateTax)} in estate tax` : '';
    record(
      descendantLife,
      'finance',
      `I inherited ${parts.join(' and ')} from ${prevName}’s estate (${distribution.sharePercent}% share${taxNote}).`,
    );
  }

  return descendantLife;
}
