import assert from 'node:assert/strict';
import test from 'node:test';
import { carById, legacyCarBasePrices } from '../src/data/cars.ts';
import { employers } from '../src/data/employers.ts';
import { cityCatalog, countries } from '../src/data/geography.ts';
import type { CountryId } from '../src/data/geography.ts';
import { jobById, legacyJobSalaryBands } from '../src/data/jobs.ts';
import { legacyMotorcycleBasePrices, motorcycleById } from '../src/data/motorcycles.ts';
import { policyForCountry } from '../src/data/nationalPolicies.ts';
import { assetById } from '../src/data/shops.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { countryWageMultipliers, marketSalaryFactor, salaryBand } from '../src/engine/pricing.ts';
import { makeOwnership, propertyQuote } from '../src/engine/property.ts';
import { newWorld } from '../src/engine/world.ts';

function firstCity(countryId: CountryId) {
  const cityId = countries[countryId].cities[0]!;
  return cityCatalog[cityId].name;
}

function firstEmployerIn(countryId: CountryId) {
  return employers.find((employer) => employer.countryId === countryId)!;
}

function makeAdultIn(countryId: CountryId, seed = 202601) {
  const country = countries[countryId];
  const life = createLife(seed, {
    firstName: 'Alex',
    lastName: 'Mercer',
    gender: 'man',
    birthYear: 1998,
    country: country.name,
    city: firstCity(countryId),
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 26;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, countryId);
  return life;
}

test('Car and motorcycle prices reflect realistic USD retail scales', () => {
  const life = makeAdultIn('us', 202601);

  const agya = propertyQuote(life, assetById.get('toyota-agya')!).price / 100;
  const fortuner = propertyQuote(life, assetById.get('toyota-fortuner')!).price / 100;
  const aventador = propertyQuote(life, assetById.get('lamborghini-aventador')!).price / 100;
  const beat = propertyQuote(life, assetById.get('honda-beat')!).price / 100;
  const h2r = propertyQuote(life, assetById.get('kawasaki-ninja-h2r')!).price / 100;

  assert.ok(agya >= 9_000 && agya <= 18_000, `Expected Toyota Agya around $11.8k, got $${agya}`);
  assert.ok(fortuner >= 35_000 && fortuner <= 60_000, `Expected Toyota Fortuner around $44k, got $${fortuner}`);
  assert.ok(aventador >= 420_000 && aventador <= 680_000, `Expected Lamborghini Aventador around $520k, got $${aventador}`);
  assert.ok(beat >= 1_200 && beat <= 2_500, `Expected Honda Beat around $1.5k, got $${beat}`);
  assert.ok(h2r >= 45_000 && h2r <= 80_000, `Expected Kawasaki Ninja H2R around $58k, got $${h2r}`);
  assert.ok(carById.get('lamborghini-aventador')!.price > carById.get('toyota-fortuner')!.price);
  assert.ok(motorcycleById.get('kawasaki-ninja-h2r')!.price > motorcycleById.get('honda-beat')!.price);
});

test('Job salaries scale realistically by profession and national economy', () => {
  const swe = jobById.get('software-engineer')!;
  const cashier = jobById.get('cashier')!;
  const doctor = jobById.get('doctor')!;

  const salaryFor = (countryId: CountryId, job: typeof swe) => {
    const world = newWorld(777, 2026, true, countryId);
    const employer = firstEmployerIn(countryId);
    const factor = marketSalaryFactor(world, job, employer.id, firstCity(countryId));
    const [min, max] = salaryBand(job, factor);
    return { min: min / 100, max: max / 100 };
  };

  const usSwe = salaryFor('us', swe);
  const deSwe = salaryFor('de', swe);
  const jpSwe = salaryFor('jp', swe);
  const cnSwe = salaryFor('cn', swe);
  const idSwe = salaryFor('id', swe);
  const usCashier = salaryFor('us', cashier);
  const idCashier = salaryFor('id', cashier);
  const usDoctor = salaryFor('us', doctor);

  assert.ok(usSwe.min >= 100_000 && usSwe.max <= 220_000, `US SWE expected $100k-$220k, got $${usSwe.min}-$${usSwe.max}`);
  assert.ok(idSwe.min >= 20_000 && idSwe.max <= 55_000, `ID SWE expected $20k-$55k, got $${idSwe.min}-$${idSwe.max}`);
  assert.ok(usCashier.min >= 25_000 && usCashier.max <= 65_000, `US Cashier expected $25k-$65k, got $${usCashier.min}-$${usCashier.max}`);
  assert.ok(idCashier.min >= 6_000 && idCashier.max <= 20_000, `ID Cashier expected $6k-$20k, got $${idCashier.min}-$${idCashier.max}`);
  assert.ok(usDoctor.min >= 140_000 && usDoctor.max <= 300_000, `US Doctor expected $140k-$300k, got $${usDoctor.min}-$${usDoctor.max}`);

  // Strict national economic hierarchy
  assert.ok(countryWageMultipliers.us > countryWageMultipliers.de);
  assert.ok(countryWageMultipliers.de > countryWageMultipliers.jp);
  assert.ok(countryWageMultipliers.jp > countryWageMultipliers.cn);
  assert.ok(countryWageMultipliers.cn > countryWageMultipliers.id);
  assert.ok(usSwe.min > deSwe.min && deSwe.min > jpSwe.min && jpSwe.min > cnSwe.min && cnSwe.min > idSwe.min);
  assert.ok(usDoctor.min > usSwe.min && usSwe.min > usCashier.min);
});

test('Progressive national tax brackets align with USD-cent salary scale', () => {
  const usTax = policyForCountry('us').tax;
  const idTax = policyForCountry('id').tax;

  assert.ok(usTax.brackets[0]![0] >= 1_000_000, `US first tax bracket should be >= $10,000, got ${usTax.brackets[0]![0] / 100}`);
  assert.ok(usTax.brackets[1]![0] >= 5_000_000, `US second tax bracket should be >= $50,000, got ${usTax.brackets[1]![0] / 100}`);
  assert.ok(idTax.brackets[0]![0] >= 800_000, `ID first tax bracket should be >= $8,000, got ${idTax.brackets[0]![0] / 100}`);
});

test('Legacy saves with pre-rebalance car, motorcycle, and job salary still pass strict decodeLife', () => {
  const life = makeAdultIn('id', 991122);

  // Inject pre-rebalance vehicle ownership acquisitions
  const oldCarPrice = legacyCarBasePrices.get('toyota-fortuner')!;
  const oldBikePrice = legacyMotorcycleBasePrices.get('honda-beat')!;
  life.property.owned.push(
    makeOwnership({
      id: 'toyota-fortuner',
      year: life.year,
      source: 'purchase',
      city: life.character.city,
      acquisition: { price: oldCarPrice, priceIndex: 10000, marketIndex: 10000 },
    }, 0),
    makeOwnership({
      id: 'honda-beat',
      year: life.year,
      source: 'purchase',
      city: life.character.city,
      acquisition: { price: oldBikePrice, priceIndex: 10000, marketIndex: 10000 },
    }, 1),
  );

  // Inject a pre-rebalance employment record with legacy salary
  const employer = employers.find((item) => item.countryId === 'id' && item.industries.includes('Technology'))!;
  const legacySweBand = legacyJobSalaryBands.get('software-engineer')!;
  life.career.current = {
    jobId: 'software-engineer',
    initialJobId: 'software-engineer',
    employerId: employer.id,
    startedYear: life.year,
    startingSalary: legacySweBand[0],
    startingFactor: 10000,
    salary: legacySweBand[0],
    promotions: [],
    salaryHistory: [],
    performance: 72,
    satisfaction: 74,
    security: 75,
    stress: 25,
    warnings: 0,
    review: 'new',
    hours: 40,
  };

  const decoded = decodeLife(JSON.stringify(life));
  assert.ok(decoded, 'Legacy save with pre-rebalance vehicles & salary should decode cleanly');
  assert.equal(decoded.career.current?.salary, legacySweBand[0]);
  assert.ok(decoded.property.owned.some((asset) => asset.id === 'toyota-fortuner' && asset.acquisition?.price === oldCarPrice));
  assert.ok(decoded.property.owned.some((asset) => asset.id === 'honda-beat' && asset.acquisition?.price === oldBikePrice));
});
