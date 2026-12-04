import { genderLabels } from './data/veyra.ts';
import type { adoptionCandidates } from './engine/adoption.ts';
import { hasVisionPrescription, usesPrescribedLenses } from './engine/appearance.ts';
import type { Accessories } from './engine/appearance.ts';
import { adoptionFeeFor } from './engine/adoption.ts';
import { npcRandom } from './engine/npcs.ts';
import { bookingIssue, cosmeticPreview, cosmeticQuote, currentRecovery, findProcedure, followUpIssue, procedureTarget, surgeonName, surgeons } from './engine/plasticSurgery.ts';
import { venueFor } from './data/localVenues.ts';
import type { CosmeticTarget, ProcedureId, SurgeonId } from './engine/plasticSurgery.ts';
import type { Life } from './engine/types.ts';
import { money } from './i18n/en.ts';

export const eyewearField = { key: 'glasses', title: 'Eyewear', detail: 'Choose your eyewear', label: 'Glasses', icon: 'glasses', remove: 'No Glasses' } as const;
export const accessoryFields = [
  eyewearField,
  { key: 'hat', title: 'Headwear', detail: 'Choose your headwear', label: 'Hat', icon: 'hat', remove: 'No Hat' },
] as const;
export type AccessoryField = typeof accessoryFields[number];

export function prescriptionDetail(life: Life, accessories?: Accessories) {
  if (!hasVisionPrescription(life)) return undefined;
  return usesPrescribedLenses(accessories) ? 'Prescribed lenses equipped.' : 'Prescription on file. Vision correction is inactive without prescribed lenses.';
}

export type Candidate = ReturnType<typeof adoptionCandidates>[number];
export function adoptionProfile(life: Life, candidate: Candidate) {
  const { person, birthplace } = candidate;
  const hobbies = person.age >= 12 ? ['Music and writing', 'Team sports and drawing', 'Reading and puzzles'] as const :
    person.age >= 4 ? ['Drawing and outdoor games', 'Reading and building things', 'Music and crafts'] as const :
    person.age === 1 ? ['Board books and sing-alongs', 'Stacking cups and playing peekaboo', 'Picture books and soft toys'] as const :
    person.age === 2 ? ['Coloring and picture books', 'Toy animals and music', 'Building blocks and simple puzzles'] as const :
      ['Story time and drawing', 'Pretend play and simple puzzles', 'Building with blocks and outdoor play'] as const;
  const interest = npcRandom(life, `adoption-profile:${person.id}`).pick(hobbies);
  const needs = person.health < 60 ? 'A calm settling-in routine and coordination with a care provider' :
    person.age === 1 ? 'Predictable feeding, rest, and close daily supervision' : 'A predictable routine and help settling in';
  return {
    details: [
      { label: 'Age', value: person.age },
      { label: 'Gender identity', value: genderLabels[person.gender] },
      { label: 'Birthplace', value: birthplace },
      { label: 'Adoption fee', value: money(adoptionFeeFor(life.character.city)) },
    ],
    care: [
      { label: 'Interests', value: interest },
      { label: 'Support needs', value: needs },
    ],
  };
}

export function adoptionMetrics(candidate: Candidate) {
  return [
    { label: 'Health', value: candidate.person.health },
    { label: 'Smarts', value: candidate.smarts },
    { label: 'Looks', value: candidate.looks },
    { label: 'Behavior', value: candidate.behavior },
  ];
}

export type CosmeticSelection = { procedure: ProcedureId; surgeon: SurgeonId; target?: CosmeticTarget };
export function newCosmeticSelection(life: Life, procedure: NonNullable<ReturnType<typeof findProcedure>>): CosmeticSelection {
  const current = life.personalCare?.assessed;
  if (current?.procedure === procedure.id && current.city === life.character.city && current.year === life.year) {
    return { procedure: current.procedure, surgeon: current.surgeon, ...(current.target ? { target: current.target } : {}) };
  }
  const target = procedureTarget(life, procedure)[0];
  return { procedure: procedure.id, surgeon: 'local', ...(target ? { target } : {}) };
}

export function cosmeticDetails(life: Life, selection?: CosmeticSelection) {
  if (!selection) return;
  const procedure = findProcedure(selection.procedure)!;
  const surgeon = surgeons.find(({ id }) => id === selection.surgeon)!;
  const quote = cosmeticQuote(life, procedure, surgeon);
  const assessment = life.personalCare?.assessed;
  const consulted = assessment?.procedure === procedure.id && assessment.surgeon === surgeon.id &&
    assessment.target === selection.target && assessment.year === life.year && assessment.city === life.character.city;
  return {
    procedure, targets: procedureTarget(life, procedure), portrait: cosmeticPreview(life.character.appearance, procedure, selection.target),
    prediction: procedure.feature ? 'Preview of the requested shape. The final result depends on recovery.' :
      procedure.id === 'botox' ? 'Temporary treatment. The portrait does not show this change.' : 'The result is described after recovery. This portrait does not show that area in detail.',
    providers: surgeons.map((item) => {
      const estimate = cosmeticQuote(life, procedure, item);
      return { surgeon: { ...item, name: surgeonName(life.character.city, item.id) },
        detail: `${item.quality} · ${money(estimate.fee)} · ${estimate.focused ? 'Procedure focus' : 'General experience'} · ${venueFor(life.character.city, 'hospital').name}` };
    }),
    fee: money(quote.fee),
    forecast: `Veyra game odds: ${quote.satisfactory}% satisfactory, ${quote.complication}% complication.`,
    issue: quote.issue, consulted, bookingIssue: consulted ? bookingIssue(life, procedure.id, surgeon.id) : null,
  };
}

export function cosmeticProgress(life: Life) {
  const recovery = currentRecovery(life);
  const assessment = life.personalCare?.assessed;
  return {
    recovery, issue: recovery ? followUpIssue(life) : null,
    needsDoctor: !!recovery?.medicalCase && life.illnesses.some(({ id }) => id === recovery.medicalCase),
    consultation: assessment?.year === life.year && assessment.city === life.character.city ? findProcedure(assessment.procedure) : undefined,
    history: (life.personalCare?.records ?? []).slice().reverse().map((record) => ({
      key: record.year, label: `${record.year} · ${findProcedure(record.procedure)!.title}`,
      value: `${record.stage === 'recovering' ? 'In recovery' : record.stage === 'interrupted' ? 'Recovery interrupted' : record.outcome}
        · ${surgeonName(record.city, record.surgeon)} · ${money(record.fee)}`.replace(/\s+/g, ' '),
    })),
  };
}
