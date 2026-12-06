import { ensureNpc, npcProfile } from './npcs.ts';
import { findContact } from './school.ts';
import type { Contact, Life } from './types.ts';
import { money } from '../i18n/en.ts';
import { caregiverAvailable, legalCaregivers } from './legalStatus.ts';

type Approval = { parent: Contact; amount: number };
export type FamilyMedicalSupport = Approval | { refusal: string };

export function familyMedicalOffer(life: Life, fee: number, ownCare: boolean, issue: string | null, unpaid: string):
  { issue: string | null; support?: FamilyMedicalSupport } {
  if (issue || life.character.bank >= fee) return { issue };
  if (!ownCare || life.character.age >= 18) return { issue: unpaid };

  const parents = legalCaregivers(life).flatMap((id) => {
    const parent = findContact(life, id);
    return caregiverAvailable(life, parent) ? [parent] : [];
  });
  const affordable = parents.flatMap((parent) => {
    const { traits, savings, income, expenses, commitments } = npcProfile(life, parent);
    const reserve = Math.round(Math.max(0, expenses + commitments - income) / 4);
    if (savings - reserve < fee) return [];
    const { trust, affection } = parent.bond;
    const willingness = .55 * traits.empathy + .20 * traits.loyalty + .15 * trust + .10 * affection -
      .20 * traits.materialism - 18 * fee / savings;
    return [{ parent, willingness }];
  }).sort((a, b) => b.willingness - a.willingness);
  const best = affordable[0];
  const support: FamilyMedicalSupport = best && best.willingness >= 40 ? { parent: best.parent, amount: fee } : {
    refusal: !parents.length ? 'No caregiver is available to cover this appointment.' :
      !best ? 'My family cannot afford this appointment right now.' :
        'My family decided not to pay for this appointment.',
  };
  return { issue: null, support };
}

export function payFamilyMedical(life: Life, { parent, amount }: Approval) {
  ensureNpc(life, parent).savings -= amount;
  return ` ${parent.name} paid ${money(amount)} for my care.`;
}
