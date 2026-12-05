import { clinicalDefinition, specialties } from './data/medicalCatalog.ts';
import { countries, countryOf } from './data/geography.ts';
import { policyForCity } from './data/nationalPolicies.ts';
import { advancedOffer, inpatient, localSpecialist, screeningNames } from './engine/advancedMedical.ts';
import { coverageCatalog } from './engine/advancedMedicalTypes.ts';
import type { MedicalVisit } from './engine/advancedMedicalTypes.ts';
import { coverageCountry } from './engine/medicalFinance.ts';
import { currentResidency, residentMedicalShare } from './engine/residency.ts';
import { caseVisibleToPlayer } from './engine/health.ts';
import { caseId, illnesses, playerPatient } from './engine/healthTypes.ts';
import type { HealthService, IllnessCase } from './engine/healthTypes.ts';
import { findContact } from './engine/school.ts';
import type { Life } from './engine/types.ts';
import { illnessSummary } from './healthView.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export const medicalMenus = {
  specialists: { title: 'Medical Specialists', icon: 'medical', detail: 'Find the right specialist for a medical case.' },
  hospital: { title: 'Hospital & Surgery', icon: 'ambulance', detail: 'Review admission, treatment, and discharge.' },
  'mental-clinic': { title: 'Mental Healthcare', icon: 'thoughts', detail: 'Review assessment, therapy, and psychiatric care.' },
  dental: { title: 'Dental Care', icon: 'medical', detail: 'Get an exam or treat an existing concern.' },
  vision: { title: 'Eye Care', icon: 'eye', detail: 'Book a routine exam or see an eye specialist.' },
  rehab: { title: 'Physiotherapy & Rehabilitation', icon: 'fitness', detail: 'Work through an injury recovery plan.' },
  checkup: { title: 'Checkups', icon: 'search', detail: 'Review symptoms and referrals with a clinician.' },
  screening: { title: 'Screening', icon: 'search', detail: 'Choose an age- or condition-specific screening.' },
  vaccinations: { title: 'Vaccinations', icon: 'syringe', detail: 'Review seasonal protection before booking.' },
  prenatal: { title: 'Prenatal Care', icon: 'calendar', detail: 'Book a checkup during a pregnancy.' },
  conditions: { title: 'Active Conditions', icon: 'medical', detail: 'Review symptoms and care for known cases.' },
  plans: { title: 'Treatment Plans', icon: 'calendar', detail: 'Review, pause, or resume ongoing care.' },
  coverage: { title: 'Health Coverage', icon: 'bank', detail: 'Compare optional private coverage and public care.' },
  history: { title: 'Medical History', icon: 'history', detail: 'Read medical milestones and recent appointments.' },
} as const satisfies Record<string, { title: string; icon: Emoji; detail: string }>;

export type MedicalMenu = keyof typeof medicalMenus;
export const isMedicalMenu = (id: string): id is MedicalMenu => Object.hasOwn(medicalMenus, id);
export const doctorsSections: readonly { title: string; services: readonly (HealthService | MedicalMenu)[] }[] = [
  { title: 'General Healthcare', services: ['doctor', 'emergency', 'hospital', 'specialists', 'monitor'] },
  { title: 'Specialized Care', services: ['mental-clinic', 'psychiatrist', 'vision', 'optometrist', 'dental', 'rehab'] },
  { title: 'Reproductive Health', services: ['prenatal', 'sti-screening', 'sti-treatment', 'sti-prevention', 'birth-control'] },
  { title: 'Preventive Care', services: ['checkup', 'screening', 'vaccinations'] },
  { title: 'Medical Management', services: ['conditions', 'plans', 'coverage', 'history'] },
  { title: 'Donations', services: ['donate-blood', 'donate-plasma'] },
];

export type MedicalOption = { label: string; price: string; coverage: string; payment?: ReturnType<typeof advancedOffer>['payment'];
  issue: string | null; visit: MedicalVisit; asksParent?: true };

export function medicalOption(life: Life, label: string, visit: MedicalVisit): MedicalOption {
  const { fee, payment, issue, support } = advancedOffer(life, visit);
  const reductions = [payment?.insurer ? `Private cover ${money(payment.insurer)}` : '',
    payment?.public ? `Public cover ${money(payment.public)}` : ''].filter(Boolean).join(' · ');
  return { label, price: fee ? money(fee) : 'Free', coverage: reductions, payment, issue, visit, ...(support ? { asksParent: true } : {}) };
}

function caseList(life: Life, menu: MedicalMenu) {
  return life.illnesses.flatMap((item) => {
    const npc = item.patient === playerPatient ? undefined : findContact(life, item.patient);
    if (!caseVisibleToPlayer(life, item, npc)) return [];
    const definition = clinicalDefinition(item.illness);
    const eligible = menu === 'conditions' || !!definition && (
      menu === 'specialists' && definition.kind !== 'mental' ||
      menu === 'mental-clinic' && definition.kind === 'mental' ||
      menu === 'vision' && definition.specialty === 'eye' ||
      menu === 'dental' && definition.specialty === 'dental' ||
      menu === 'rehab' && definition.kind === 'injury' && definition.function !== 'comfort' ||
      menu === 'hospital' && !!definition.hospital ||
      menu === 'plans' && !!item.clinical?.plan);
    if (!eligible || (!npc && item.patient !== playerPatient)) return [];
    return [{ id: caseId(item), item, npc, definition, label: `${npc?.name ?? 'You'} · ${illnessSummary(item)}` }];
  });
}

export function clinicalCaseOptions(life: Life, menu: MedicalMenu, item: IllnessCase): MedicalOption[] {
  const id = caseId(item);
  const npc = item.patient === playerPatient ? undefined : findContact(life, item.patient);
  const definition = clinicalDefinition(item.illness);
  const state = item.clinical;
  const add = (label: string, visit: MedicalVisit) => medicalOption(life, label, visit);
  if (!definition) return [];
  const displayName = item.diagnosis === 'diagnosed' || !definition.referral || !!state?.referred ?
    localSpecialist(life, npc?.city ?? life.character.city, definition.specialty).label : 'Specialist Assessment';
  const specialist = () => add(displayName, { service: 'specialist', caseId: id });
  const opts: MedicalOption[] = [];
  if (menu === 'specialists' || menu === 'dental' || menu === 'vision') opts.push(specialist());
  if (menu === 'mental-clinic') opts.push(
    add('Psychotherapy', { service: 'therapy', caseId: id }),
    add('Clinician-Managed Medication', { service: 'medication', caseId: id }));
  if (menu === 'rehab') opts.push(add('Physiotherapy Appointment', { service: 'rehab', caseId: id }));
  if (menu === 'hospital') {
    const stages = { admitted: 'treat', treated: 'monitor', monitoring: 'discharge' } as const;
    const stage = state?.hospital?.stage;
    const next = stage && (stage in stages) ? stages[stage as keyof typeof stages] : 'admit';
    const labels = { admit: 'Arrange Admission', treat: 'Proceed with Treatment', monitor: 'Review Monitoring', discharge: 'Discharge & Follow-Up' };
    opts.push(add(labels[next], { service: 'hospital', caseId: id, step: next }));
  }
  if (menu === 'plans' && state?.plan) {
    opts.push(add('Book Plan Review', { service: 'plan', caseId: id, change: 'review' }));
    if (state.plan.status === 'active') opts.push(add('Pause Plan', { service: 'plan', caseId: id, change: 'pause' }));
    if (state.plan.status === 'paused') opts.push(add('Resume Plan', { service: 'plan', caseId: id, change: 'resume' }));
  }
  if (menu === 'conditions' && npc) opts.push(add('Offer Care & Support', { service: 'caregiving', caseId: id }));
  if (menu === 'conditions' && !npc && !inpatient(item) && !item.urgent && definition.kind !== 'mental') opts.push(specialist());
  return opts;
}

export function healthcareFacts(life: Life) {
  const state = life.medical?.advanced;
  const active = life.illnesses.filter((item) => item.patient === playerPatient).length;
  if (!state && !active) return [];
  const expense = state?.expenses;
  return [
    { label: 'Current medical cases', value: String(active) },
    { label: 'Hospital admissions', value: String(state?.admissions ?? 0) },
    { label: 'Recorded out-of-pocket costs', value: money(expense?.patient ?? 0) },
    { label: 'Public and private contributions', value: money((expense?.public ?? 0) + (expense?.insurer ?? 0)) },
    ...(expense?.family ? [{ label: 'Contributions from parents', value: money(expense.family) }] : []),
    { label: 'Outstanding medical bills', value: money(0) },
  ];
}

function historyRows(life: Life) {
  const state = life.medical?.advanced;
  const entries = [...(state?.recent ?? []), ...(state?.milestones ?? [])]
    .filter((entry) => entry.patient === playerPatient || entry.shared)
    .sort((a, b) => b.id - a.id);
  const documented = new Set(entries.flatMap((entry) => entry.caseId ? [entry.caseId] : []));
  const retained = (life.medical?.resolved ?? []).filter(({ case: item, id }) => item.patient === playerPatient && !documented.has(id))
    .reverse().map(({ year, case: item }) => ({
      label: `${year} · Archived Case`, value: illnessSummary(item),
    }));
  return [...entries.map((entry) => {
    const condition = entry.condition as keyof typeof illnesses | undefined;
    const event = entry.event.charAt(0).toUpperCase() + entry.event.slice(1);
    const person = entry.patient !== playerPatient ? findContact(life, entry.patient)?.name : null;
    return { key: `history-${entry.id}`, label: `${entry.year} · ${event}`, value: [
      person, entry.known && condition ? illnesses[condition].name : null, entry.detail,
      entry.expense?.patient ? money(entry.expense.patient) : null,
    ].filter(Boolean).join(' · ') };
  }), ...retained];
}

export function clinicDetails(life: Life, menu: MedicalMenu, selected?: string) {
  const cases = caseList(life, menu);
  const current = cases.find((item) => item.id === selected) ?? cases[0];
  const state = life.medical?.advanced;
  const rows: { key?: string; label: string; value: string }[] = [];
  const options = current ? clinicalCaseOptions(life, menu, current.item) : [];
  const screening = (service: keyof typeof screeningNames) => options.push(medicalOption(life, screeningNames[service], { service }));
  if (menu === 'checkup') screening('checkup');
  if (menu === 'screening') screening('cardiometabolic');
  if (menu === 'vision') screening('eye-exam');
  if (menu === 'dental') screening('dental-exam');
  if (menu === 'prenatal') screening('prenatal');
  if (menu === 'vaccinations') screening('respiratory-vaccine');
  if (menu === 'history') rows.push(...historyRows(life));
  if (menu === 'coverage') {
    const policy = state?.coverage;
    const region = countryOf(life.character.city);
    const issuer = policy && coverageCountry(life, policy);
    const { model } = policyForCity(life.character.city).health;
    const share = residentMedicalShare(life, region);
    rows.push({ label: 'Public Care', value: model },
      { label: 'Residency coverage', value: `${currentResidency(life).type} · ${share === 0 ? 'No standard subsidy' :
        share < 1 ? 'Limited resident subsidy' : 'Standard resident eligibility'}` });
    if (policy) {
      rows.push({ label: coverageCatalog[policy.id].label.replace('Veyra', countries[issuer ?? region].name),
        value: issuer === region ? `${policy.status} · Auto renewal ${policy.auto ? 'on' : 'off'}` : 'Issued abroad · Local enrollment required' },
        { label: 'Deductible met', value: money(policy.deductible) }, { label: `Insurer paid in ${policy.year}`, value: money(policy.insurer) });
      if (policy.status === 'active' && issuer === region) options.push(medicalOption(life, 'Toggle Auto Renewal', { service: 'coverage', change: 'toggle' }),
        medicalOption(life, 'Cancel Coverage', { service: 'coverage', change: 'cancel' }));
      if (policy.status === 'lapsed' && issuer === region) options.push(medicalOption(life, 'Renew Coverage', { service: 'coverage', change: 'renew' }));
    }
    if (!policy || issuer !== region || policy.year < life.year || policy.status === 'lapsed') {
      for (const id of ['standard', 'extended'] as const) {
        const plan = coverageCatalog[id];
        const label = plan.label.replace('Veyra', life.world.country);
        rows.push({ label, value: `${Math.round(plan.percent * 100)}% after ${money(plan.deductible)} deductible · ${money(plan.limit)} annual coverage limit` });
        options.push(medicalOption(life, `Join ${label}`, { service: 'coverage', change: 'join', id }));
      }
    }
  }
  if (current) {
    rows.unshift({ label: 'Current Case', value: current.label });
    const plan = current.item.clinical?.plan;
    if (menu === 'plans' && plan) rows.push(
      { label: 'Provider', value: `${specialties[plan.provider][0]} · ${plan.city}` },
      { label: 'Plan', value: `${plan.kind} · ${plan.status} · since ${plan.started}` },
      { label: 'Follow-up', value: String(plan.followUp) },
      { label: 'Response & adherence', value: `${plan.response}% · ${plan.adherence}%` });
    const hospital = current.item.clinical?.hospital;
    if (menu === 'hospital' && hospital) rows.push({ label: 'Hospital Stage', value: `${hospital.stage} · ${hospital.city}` });
  }
  if (!rows.length && !options.length) rows.push({ label: 'Availability', value: 'There are no relevant records or cases.' });
  return { cases, current, rows, options };
}
