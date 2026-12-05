import { countries, countryOf, isCity, isCountryId } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { institutionById, programById, schoolCampusById } from '../data/academics.ts';
import { employerById, employersForJob } from '../data/employers.ts';
import { jobById } from '../data/jobs.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { professionForJob } from '../data/professions.ts';
import { recognitionPolicies } from '../data/recognitionPolicies.ts';
import { vacationRoute } from '../data/travelRoutes.ts';
import { meetsJobQualification } from '../engine/academicRequirements.ts';
import { interviewChoices } from '../engine/careerTypes.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { applicationStatuses, citizenshipReceipt, dependentResidencyReceipt, immigrationReceipt, migrationPaths, migrationReceipt, recognitionReceipt, residencyReceipt } from '../engine/migrationTypes.ts';
import { credentialCountry, legacyRegulatedProfessions, regulatedProfessions, relevantCredential } from '../engine/qualificationRecognition.ts';
import { salaryBand, salaryFactorBounds } from '../engine/pricing.ts';
import { isHouse } from '../engine/property.ts';
import type { Contact, Life } from '../engine/types.ts';
import { validWorld } from './worldCodec.ts';

export { historicalCountry } from '../engine/internationalWorld.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const oneOf = (value: unknown, items: readonly string[]) => items.some((item) => item === value);

function validEvidence(life: Life, item: Record<string, unknown>, year: number) {
  const { jobs, study, pathway, evidenceRequired } = item;
  const supported = pathway === 'employment' || pathway === 'education';
  if ((evidenceRequired !== undefined && (evidenceRequired !== true || !supported)) ||
    item.status === 'conditional' && !supported || !integer(item.year, life.character.birthYear, year)) return false;
  if (jobs !== undefined) {
    if (pathway !== 'employment' || evidenceRequired !== true || !Array.isArray(jobs) || !jobs.length) return false;
    const seen = new Set<string>();
    for (const job of jobs) {
      if (!record(job) || typeof job.jobId !== 'string' || typeof job.employerId !== 'string' ||
        !integer(job.year, item.year, year) || job.expires !== job.year + 1 ||
        job.id !== `${job.year}-${job.jobId}-${job.employerId}` || seen.has(job.id) ||
        !oneOf(job.result, ['offered', 'rejected']) || !oneOf(job.interviewResponse, interviewChoices) ||
        !integer(job.competition, 0, 100) || !integer(job.factor, ...salaryFactorBounds)) return false;
      const definition = jobById.get(job.jobId);
      if (!definition || definition.type !== 'full-time' || employerById.get(job.employerId)?.city !== item.city ||
        !employersForJob(definition.id).some(({ id }) => id === job.employerId) ||
        !integer(job.salary, ...salaryBand(definition, job.factor))) return false;
      seen.add(job.id);
    }
  }
  if (study === undefined) return true;
  if (pathway !== 'education' || evidenceRequired !== true || !record(study) || !oneOf(study.funding, ['cash', 'student-loan'])) return false;
  const admission = life.academic.applications.find(({ id }) => id === study.admission);
  const program = admission && programById.get(admission.programId);
  return !!admission && admission.result !== 'rejected' && !!program &&
    institutionById.get(program.institutionId)?.city === item.city && study.expires === admission.year + 2;
}

function validNpcResidency(raw: unknown, life: Life, contacts: readonly Contact[],
  sponsorPaid: (label: string, price: number, date: number, country: CountryId) => boolean) {
  if (raw === undefined) return true; // Phase 6 saves derive their initial grants from the move records.
  if (!record(raw)) return false;
  const arrivals = new Map<string, { application: string; city: Life['character']['city']; pathway: string; year: number; initial: string }[]>();
  for (const move of life.international?.moves ?? []) {
    for (const member of move.members) {
      const history = arrivals.get(member.id) ?? [];
      history.push({ application: move.application, city: move.destination, pathway: move.pathway, year: move.year, initial: member.residence });
      arrivals.set(member.id, history);
    }
  }
  if (Object.keys(raw).length !== arrivals.size) return false;
  for (const [id, history] of arrivals) {
    const entries = raw[id];
    const person = contacts.find((contact) => contact.id === id);
    if (!person || !Array.isArray(entries) || entries.length !== history.length) return false;
    for (const [index, entry] of entries.entries()) {
      const arrival = history[index]!;
      const country = countryOf(arrival.city);
      const policy = policyForCountry(country).immigration;
      if (!record(entry) || entry.application !== arrival.application || entry.country !== country ||
        entry.arrived !== arrival.year || entry.initial !== arrival.initial || entry.pathway !== arrival.pathway ||
        (entry.initial === 'temporary' ? !integer(entry.initialExpiry, arrival.year + 1, arrival.year + 20) : entry.initialExpiry !== undefined) ||
        !Array.isArray(entry.changes)) return false;
      let at = arrival.year;
      let status = arrival.initial;
      let expires = Number(entry.initialExpiry ?? 0);
      const last = Math.min(history[index + 1]?.year ?? life.year, life.year);
      for (const change of entry.changes) {
        if (!record(change) || !integer(change.year, at + 1, last) || !integer(change.fee, 1) || status === 'citizen') return false;
        at = change.year;
        if (change.kind === 'renewal') {
          if (status !== 'temporary' || expires > at + 1 || change.fee !== policy.renewalFee ||
            change.expires !== at + policy.permitYears || Number(change.expires) <= expires) return false;
          if (change.sponsored !== undefined && (change.sponsored !== true || !life.social.parents[id]?.includes('self') ||
            at - (life.social.profiles[id]?.born ?? life.year - person.age) >= 18 ||
            !sponsorPaid(dependentResidencyReceipt(id, country, at), change.fee, at, country))) return false;
          expires = change.expires as number;
        } else if (change.kind === 'permanent') {
          if (status !== 'temporary' || expires <= at || at - arrival.year < policy.permanentYears || change.fee !== policy.permanentFee) return false;
          status = 'permanent';
        } else if (change.kind === 'citizenship') {
          const born = life.social.profiles[id]?.born;
          if (status !== 'permanent' || at - arrival.year < policy.citizenshipYears ||
            born !== undefined && at - born < policy.age || change.fee !== policy.naturalizationFee ||
            !Array.isArray(change.released) || new Set(change.released).size !== change.released.length ||
            !change.released.every((item) => isCountryId(item) && item !== country && (!policy.dual || !policyForCountry(item).immigration.dual))) return false;
          status = 'citizen';
        } else return false;
      }
    }
  }
  return true;
}

export function validateInternational(life: Life, contacts: readonly Contact[]) {
  const raw: unknown = life.international;
  const active = countryOf(life.character.city);
  const born = life.character.birthYear;
  const year = life.year;
  const receipts = new Map<string, { count: number; year: number; amount: number; index: number }>();
  for (const [index, item] of life.transactions.entries()) {
    if (item.category === 'pets' && item.detail?.kind === 'pet') continue; // Pet receipts are reconciled by the pet codec.
    if (!/^(Immigration application · immigration-|International relocation · immigration-|Residency · |Dependent residency · |Naturalization · |Credential recognition · )/.test(item.label)) continue;
    if (item.category !== (item.label.startsWith('Credential recognition') ? 'training' : 'travel')) return false;
    const last = receipts.get(item.label);
    receipts.set(item.label, { count: (last?.count ?? 0) + 1, year: item.year, amount: item.amount, index });
  }
  if (raw === undefined) return !receipts.size && !life.career.applications.some(({ validUntil }) => validUntil !== undefined);
  if (!record(raw) || !isCountryId(raw.initialCountry) || !record(raw.archivedWorlds) || !Array.isArray(raw.applications) ||
    !Array.isArray(raw.moves) || !Array.isArray(raw.residences) || raw.residences.length !== raw.moves.length + 1 ||
    !Array.isArray(raw.citizenships) || !raw.citizenships.length || !Array.isArray(raw.residencyHistory) || !Array.isArray(raw.recognitions)) return false;

  const consume = (label: string, price: number, date: number) => {
    const receipt = receipts.get(label);
    return !!receipt && receipt.count === 1 && receipt.amount === -price && receipt.year === date && receipts.delete(label);
  };
  const paidWhileResident = (label: string, price: number, date: number, country: CountryId) => {
    const payment = receipts.get(label);
    return !!payment && historicalCountry(life, date, payment.index) === country && consume(label, price, date);
  };
  const applications = new Map<string, { application: Record<string, unknown>; index: number }>();
  for (const [index, item] of raw.applications.entries()) {
    const id = `immigration-${item?.year}-${index + 1}`;
    const receipt = receipts.get(immigrationReceipt(id));
    if (!record(item) || item.id !== id || !isCity(item.city) || !isCountryId(item.origin) || item.origin === countryOf(item.city) ||
      !integer(item.year, born, year) || !integer(item.fee, 1) || !oneOf(item.pathway, migrationPaths) || !oneOf(item.status, applicationStatuses) ||
      (item.status === 'pending' ? item.decisionYear !== undefined : item.status !== 'expired' && !integer(item.decisionYear, item.year, year)) ||
      (item.decisionYear !== undefined && !integer(item.decisionYear, item.year, year)) ||
      (item.status === 'rejected' ? typeof item.reason !== 'string' || !item.reason.trim() : item.reason !== undefined) ||
      !validEvidence(life, item, year) || !receipt || !consume(immigrationReceipt(id), item.fee, item.year)) return false;
    applications.set(id, { application: item, index: receipt.index });
  }

  const locations = new Set<CountryId>([raw.initialCountry]);
  const knownPeople = new Set(contacts.map(({ id }) => id));
  let lastYear = born - 1;
  let country = raw.initialCountry;
  const imported = new Map<string, Life['character']['city']>();
  for (const item of raw.moves) {
    if (!record(item) || typeof item.application !== 'string' || !isCity(item.origin) || !isCity(item.destination) ||
      countryOf(item.origin) !== country || country === countryOf(item.destination) || !integer(item.year, lastYear + 1, year) ||
      item.age !== item.year - born || !integer(item.cost, 1) || !Array.isArray(item.members) || !Array.isArray(item.vehicles) ||
      !oneOf(item.residence, ['citizen', 'temporary', 'permanent'])) return false;
    const approved = applications.get(item.application)?.application;
    if (!approved || approved.status !== 'completed' || approved.origin !== country || approved.city !== item.destination ||
      approved.pathway !== item.pathway || !integer(approved.decisionYear, item.year - 2, item.year) ||
      !consume(migrationReceipt(item.application), item.cost, item.year)) return false;
    if (approved.evidenceRequired === true && approved.pathway === 'employment' &&
      (typeof item.jobOffer !== 'string' || !Array.isArray(approved.jobs) || !approved.jobs.some((offer) =>
        offer.id === item.jobOffer && offer.result === 'offered' && offer.year <= item.year && offer.expires >= item.year))) return false;
    if (item.jobOffer !== undefined && (approved.evidenceRequired !== true || approved.pathway !== 'employment')) return false;
    if (approved.evidenceRequired === true && approved.pathway === 'education') {
      const study = approved.study;
      if (!record(study) || !integer(study.expires, item.year) || !life.academic.applications.some((admission) =>
        admission.id === study.admission && admission.year <= item.year)) return false;
    }
    const members = new Set<string>();
    for (const participant of item.members) {
      if (!record(participant) || typeof participant.id !== 'string' || typeof participant.name !== 'string' ||
        !participant.name.trim() || !knownPeople.has(participant.id) || members.has(participant.id) ||
        !oneOf(participant.residence, ['citizen', 'temporary']) ||
        participant.school !== undefined && (typeof participant.school !== 'string' ||
          schoolCampusById.get(participant.school)?.city !== item.destination ||
          !schoolCampusById.get(participant.school)?.public)) return false;
      members.add(participant.id);
    }
    if (new Set(item.vehicles).size !== item.vehicles.length || item.vehicles.length && !vacationRoute(item.origin, item.destination).options.length) return false;
    for (const id of item.vehicles) {
      const asset = life.property.owned.find((item) => item.ownershipId === id);
      const previous = imported.get(id);
      if (!asset || isHouse(asset) || asset.year > item.year || (asset.sale?.year ?? Infinity) < item.year ||
        previous !== undefined && previous !== item.origin) return false;
      imported.set(id, item.destination);
    }
    if (item.petCosts !== undefined) {
      const costs = item.petCosts;
      if (!record(costs) || !integer(costs.base, 1, item.cost) || !Array.isArray(costs.items) ||
        costs.items.length === 0 || costs.items.length > 6) return false;
      const ids = new Set<string>();
      let quoted = costs.base;
      for (const entry of costs.items) {
        if (!record(entry) || typeof entry.id !== 'string' || ids.has(entry.id) ||
          typeof entry.owner !== 'string' || entry.owner !== 'self' && !members.has(entry.owner) ||
          !integer(entry.transport, 1, item.cost) || !integer(entry.documents, 1, item.cost)) return false;
        ids.add(entry.id);
        quoted += entry.transport + entry.documents;
      }
      if (quoted !== item.cost) return false;
    }
    country = countryOf(item.destination);
    locations.add(country);
    lastYear = item.year;
  }
  if (country !== active || raw.applications.filter(({ status }) => status === 'completed').length !== raw.moves.length) return false;
  for (const offer of life.career.applications) {
    if (offer.validUntil === undefined) continue;
    const move = life.international?.moves.find(({ year }) => year === offer.year);
    const proof = move && life.international?.applications.find(({ id }) => id === move.application)?.jobs?.find(({ id }) => id === move.jobOffer);
    if (!proof || proof.jobId !== offer.jobId || proof.employerId !== offer.employerId ||
      proof.expires !== offer.validUntil || proof.salary !== offer.salary || proof.factor !== offer.factor ||
      proof.competition !== offer.competition || proof.interviewResponse !== offer.interviewResponse) return false;
  }
  if ([...imported].some(([id, city]) => life.property.owned.find(({ ownershipId }) => ownershipId === id)?.city !== city) ||
    !validNpcResidency(raw.npcResidences, life, contacts, paidWhileResident)) return false;
  for (const { application, index } of applications.values()) {
    if (!integer(application.year, born, year) || application.origin !== historicalCountry(life, application.year, index)) return false;
  }
  for (const [id, world] of Object.entries(raw.archivedWorlds)) {
    if (!isCountryId(id) || id === active || !locations.has(id) || !validWorld(world, year, born) ||
      (world as { country: string }).country !== countries[id].name) return false;
  }
  if ([...locations].some((id) => id !== active && !Object.hasOwn(raw.archivedWorlds as object, id))) return false;

  for (const [index, item] of raw.residences.entries()) {
    const move = raw.moves[index - 1];
    if (!record(item) || !isCountryId(item.country) || item.country !== (move ? countryOf(move.destination) : raw.initialCountry) ||
      item.arrived !== (move?.year ?? born) || item.pathway !== move?.pathway || !oneOf(item.type, ['temporary', 'permanent']) ||
      (item.type === 'temporary' ? !integer(item.expires, Number(item.arrived) + 1, year + 20) : item.expires !== undefined)) return false;
  }
  let citizenshipYear = born;
  const activeCitizens = new Set<CountryId>();
  for (const [index, item] of raw.citizenships.entries()) {
    if (!record(item) || !isCountryId(item.country) || !integer(item.year, citizenshipYear, year) ||
      (index ? item.method !== 'naturalization' || !integer(item.fee, 1) ||
        !paidWhileResident(citizenshipReceipt(item.country, item.year), item.fee, item.year, item.country) :
        item.method !== 'birth' || item.year !== born || item.fee !== undefined) ||
      item.releasedYear !== undefined && !integer(item.releasedYear, item.year, year)) return false;
    if (item.releasedYear === undefined) {
      if (activeCitizens.has(item.country)) return false;
      activeCitizens.add(item.country);
    }
    citizenshipYear = item.year;
  }
  if (!life.character.nationality || !activeCitizens.has(life.character.nationality)) return false;
  const recognitionKeys = new Set<string>();
  return raw.residencyHistory.every((item) => record(item) && isCountryId(item.country) && integer(item.year, born, year) &&
    (item.kind === 'renewal' || item.kind === 'permanent') && integer(item.fee, 1) &&
    paidWhileResident(residencyReceipt(item.country, item.year, item.kind), item.fee, item.year, item.country)) &&
    raw.recognitions.every((item) => {
      if (!record(item) || !isCountryId(item.country) || !integer(item.year, born, year) || typeof item.profession !== 'string' ||
        !integer(item.fee, 1)) return false;
      const profession = regulatedProfessions.find((id) => id === item.profession);
      if (!profession || item.credential === undefined && !oneOf(profession, legacyRegulatedProfessions)) return false;
      const credentialId = item.credential;
      if (credentialId !== undefined && typeof credentialId !== 'string') return false;
      const label = recognitionReceipt(item.country, profession, credentialId);
      const country = item.country;
      const date = item.year;
      const credential = life.academic.qualifications.find(({ programId }) => programId === credentialId);
      if (credentialId !== undefined) {
        const source = credential && credentialCountry(credential);
        const rule = recognitionPolicies[country][profession];
        if (!credential || !source || source === country || credential.year > date || !relevantCredential(profession, credential) ||
          !rule || item.fee !== Math.round(policyForCountry(country).immigration.fee * rule[2])) return false;
      }
      if (item.application !== undefined) {
        const payment = receipts.get(label);
        const application = typeof item.application === 'string' ? applications.get(item.application)?.application : undefined;
        if (!credential || !payment || !application || application.pathway !== 'employment' || !isCity(application.city) ||
          countryOf(application.city) !== country || application.origin !== historicalCountry(life, date, payment.index) ||
          !Array.isArray(application.jobs) || !application.jobs.some((offer) => offer.result === 'offered' &&
            offer.year <= date && offer.expires >= date && professionForJob(offer.jobId) === profession &&
            meetsJobQualification(jobById.get(offer.jobId)!, credential)) || !consume(label, item.fee, date)) return false;
      } else if (!paidWhileResident(label, item.fee, date, country)) return false;
      const key = label;
      if (recognitionKeys.has(key)) return false;
      recognitionKeys.add(key);
      return true;
    }) && !receipts.size;
}
