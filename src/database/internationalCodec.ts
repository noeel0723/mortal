import { countries, countryOf, isCity, isCountryId } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { applicationStatuses, citizenshipReceipt, immigrationReceipt, migrationPaths, migrationReceipt, recognitionReceipt, residencyReceipt } from '../engine/migrationTypes.ts';
import { regulatedProfessions } from '../engine/qualificationRecognition.ts';
import { isHouse } from '../engine/property.ts';
import type { Contact, Life } from '../engine/types.ts';
import { validWorld } from './worldCodec.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const oneOf = (value: unknown, items: readonly string[]) => items.some((item) => item === value);

export function historicalCountry(life: Life, year: number, receiptIndex = Infinity): CountryId {
  const state = life.international;
  if (!state) return countryOf(life.character.city);
  let country = state.initialCountry;
  for (const move of state.moves) {
    if (move.year > year || move.year === year && receiptIndex !== Infinity &&
      life.transactions.findIndex(({ label }) => label === migrationReceipt(move.application)) >= receiptIndex) break;
    country = countryOf(move.destination);
  }
  return country;
}

export function validateInternational(life: Life, contacts: readonly Contact[]) {
  const raw: unknown = life.international;
  const active = countryOf(life.character.city);
  const born = life.character.birthYear;
  const year = life.year;
  const receipts = new Map<string, { count: number; year: number; amount: number; index: number }>();
  for (const [index, item] of life.transactions.entries()) {
    if (!/^(Immigration application · immigration-|International relocation · immigration-|Residency · |Naturalization · |Credential recognition · )/.test(item.label)) continue;
    if (item.category !== (item.label.startsWith('Credential recognition') ? 'training' : 'travel')) return false;
    const last = receipts.get(item.label);
    receipts.set(item.label, { count: (last?.count ?? 0) + 1, year: item.year, amount: item.amount, index });
  }
  if (raw === undefined) return !receipts.size;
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
      !receipt || !consume(immigrationReceipt(id), item.fee, item.year)) return false;
    applications.set(id, { application: item, index: receipt.index });
  }

  const locations = new Set<CountryId>([raw.initialCountry]);
  const knownPeople = new Set(contacts.map(({ id }) => id));
  let lastYear = born - 1;
  let country = raw.initialCountry;
  for (const item of raw.moves) {
    if (!record(item) || typeof item.application !== 'string' || !isCity(item.origin) || !isCity(item.destination) ||
      countryOf(item.origin) !== country || country === countryOf(item.destination) || !integer(item.year, lastYear + 1, year) ||
      item.age !== item.year - born || !integer(item.cost, 1) || !Array.isArray(item.members) || !Array.isArray(item.vehicles) ||
      !oneOf(item.residence, ['citizen', 'temporary', 'permanent'])) return false;
    const approved = applications.get(item.application)?.application;
    if (!approved || approved.status !== 'completed' || approved.origin !== country || approved.city !== item.destination ||
      approved.pathway !== item.pathway || !integer(approved.decisionYear, item.year - 2, item.year) ||
      !consume(migrationReceipt(item.application), item.cost, item.year)) return false;
    const members = new Set<string>();
    for (const participant of item.members) {
      if (!record(participant) || typeof participant.id !== 'string' || typeof participant.name !== 'string' ||
        !participant.name.trim() || !knownPeople.has(participant.id) || members.has(participant.id) ||
        !oneOf(participant.residence, ['citizen', 'temporary'])) return false;
      members.add(participant.id);
    }
    if (new Set(item.vehicles).size !== item.vehicles.length || !item.vehicles.every((id) =>
      life.property.owned.some((asset) => asset.ownershipId === id && !isHouse(asset) && asset.year <= item.year))) return false;
    country = countryOf(item.destination);
    locations.add(country);
    lastYear = item.year;
  }
  if (country !== active || raw.applications.filter(({ status }) => status === 'completed').length !== raw.moves.length) return false;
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
        !oneOf(item.profession, regulatedProfessions) || !integer(item.fee, 1) ||
        !paidWhileResident(recognitionReceipt(item.country, item.profession), item.fee, item.year, item.country)) return false;
      const key = `${item.country}:${item.profession}`;
      if (recognitionKeys.has(key)) return false;
      recognitionKeys.add(key);
      return true;
    }) && !receipts.size;
}
