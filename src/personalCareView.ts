import { genderLabels } from './data/veyra.ts';
import { adoptionApplicationFee, type adoptionCandidates } from './engine/adoption.ts';
import { hasVisionPrescription, usesPrescribedLenses } from './engine/appearance.ts';
import type { Accessories } from './engine/appearance.ts';
import { adoptionCost, roomForChild } from './engine/familyLife.ts';
import { npcRandom } from './engine/npcs.ts';
import { bookingIssue, cosmeticPreview, cosmeticQuote, currentRecovery, findProcedure, followUpIssue, procedureTarget, surgeons } from './engine/plasticSurgery.ts';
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
  const hobbies = person.age === 1 ? ['Board books and sing-alongs', 'Stacking cups and playing peekaboo', 'Picture books and soft toys'] as const :
    person.age === 2 ? ['Coloring and picture books', 'Toy animals and music', 'Building blocks and simple puzzles'] as const :
      ['Story time and drawing', 'Pretend play and simple puzzles', 'Building with blocks and outdoor play'] as const;
  const interest = npcRandom(life, `adoption-profile:${person.id}`).pick(hobbies);
  const needs = person.health < 60 ? 'A calm settling-in routine and coordination with a care provider' :
    person.age === 1 ? 'Predictable feeding, rest, and close daily supervision' : 'A predictable routine and help settling in';
  const household = !roomForChild(life) ? 'Your household is currently at its care capacity.' :
    (life.career.current?.hours ?? 0) >= 40 ? 'The agency will review how the household can arrange daily care around work.' :
      life.social.household?.living === 'together' ? 'The agency will discuss daily care and the settling-in routine with your household.' :
        'The agency will discuss your daily care plan and support network.';
  return [
    { label: 'Age', value: person.age },
    { label: 'Gender identity', value: genderLabels[person.gender] },
    { label: 'Birthplace', value: birthplace },
    { label: 'Interests', value: interest },
    { label: 'Support needs', value: needs },
    { label: 'Household review', value: household },
    { label: 'Application fee', value: money(adoptionApplicationFee) },
    { label: 'Placement fee if approved', value: money(adoptionCost - adoptionApplicationFee) },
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
      return { surgeon: item, detail: `${item.quality} · ${money(estimate.fee)} · ${estimate.focused ? 'Procedure focus' : 'General experience'}` };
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
        · ${surgeons.find(({ id }) => id === record.surgeon)!.name} · ${money(record.fee)}`.replace(/\s+/g, ' '),
    })),
  };
}
