import { professionalEvent } from '../engine/careerTypes.ts';
import type { LifeEvent } from '../engine/types.ts';
import type { ProfessionId } from './professions.ts';

export const professionalChoices = ['handle', 'consult', 'refer'] as const;
export type ProfessionalChoice = typeof professionalChoices[number];
type Scenario = { professions: readonly ProfessionId[]; title: string; prompt: string; task: string;
  choices: readonly [string, string, string]; difficulty: number; activity?: true; award?: true };

export const professionalScenarios: Readonly<Partial<Record<string, Scenario>>> = {
  'medical-case': { professions: ['medicine'], title: 'Handle a Medical Case', prompt: 'A complex case came onto my list before handover.',
    task: 'medical case review', choices: ['Lead the review', 'Ask for a second opinion', 'Refer the case'], difficulty: 55, activity: true },
  'legal-case': { professions: ['law'], title: 'Handle a Legal Case', prompt: 'I had to decide how to handle conflicting documents ahead of a hearing.',
    task: 'case preparation', choices: ['Rebuild the case file', 'Review it with a colleague', 'Request an extension'], difficulty: 56, activity: true },
  'dental-case': { professions: ['dentistry'], title: 'Review a Dental Case', prompt: 'A patient had questions about a planned course of care.',
    task: 'dental case review', choices: ['Reassess the case', 'Consult a colleague', 'Arrange a specialist referral'], difficulty: 53, activity: true },
  'pharmacy-review': { professions: ['pharmacy'], title: 'Review Pharmacy Records', prompt: 'The handover revealed a discrepancy in the pharmacy records.',
    task: 'pharmacy reconciliation', choices: ['Review the records', 'Ask for a second check', 'Escalate to the shift lead'], difficulty: 52, activity: true },
  'veterinary-case': { professions: ['veterinary'], title: 'Handle a Veterinary Case', prompt: 'An owner brought in an animal whose case needed a closer look.',
    task: 'veterinary assessment', choices: ['Lead the assessment', 'Consult another clinician', 'Arrange a referral'], difficulty: 55, activity: true },
  'nursing-shift': { professions: ['nursing'], title: 'Coordinate a Shift', prompt: 'Several handovers landed on my desk at once.',
    task: 'shift handover', choices: ['Organize the handovers', 'Coordinate with my team', 'Ask the shift lead to reassign work'], difficulty: 52, activity: true },
  'software-project': { professions: ['software'], title: 'Work on a Project', prompt: 'A set of changes had to be reviewed before the next release.',
    task: 'software release review', choices: ['Own the release review', 'Pair with a colleague', 'Request more time'], difficulty: 55, activity: true },
  'engineering-review': { professions: ['engineering'], title: 'Review a Design', prompt: 'A design change reached me just before sign-off.',
    task: 'engineering design review', choices: ['Lead the design review', 'Ask for an independent check', 'Delay sign-off'], difficulty: 57, activity: true },
  'financial-records': { professions: ['accounting'], title: 'Review Financial Records', prompt: 'Two figures disagreed just before we closed the books.',
    task: 'financial reconciliation', choices: ['Trace the discrepancy', 'Reconcile it with a colleague', 'Escalate the discrepancy'], difficulty: 54, activity: true },
  'conduct-lesson': { professions: ['teaching'], title: 'Conduct a Lesson', prompt: 'My class wasn’t following a lesson I’d planned.',
    task: 'lesson redesign', choices: ['Try a different lesson plan', 'Plan it with another teacher', 'Revisit it next class'], difficulty: 51, activity: true },
  'conduct-research': { professions: ['academia'], title: 'Conduct Research', prompt: 'My first set of research results raised more questions than it answered.',
    task: 'research replication', choices: ['Run a follow-up study', 'Invite a collaborator', 'Hold the results for now'], difficulty: 58, activity: true },
  'difficult-medical-case': { professions: ['medicine', 'nursing', 'veterinary'], title: 'Difficult Clinical Case',
    prompt: 'The team disagreed on how to handle a difficult case at the end of my shift.',
    task: 'clinical case conference', choices: ['Lead a case conference', 'Request another assessment', 'Escalate to the duty lead'], difficulty: 64 },
  'patient-complaint': { professions: ['medicine', 'dentistry', 'pharmacy', 'nursing', 'veterinary'], title: 'Care Complaint',
    prompt: 'A complaint came in about a case I had worked on. The record was incomplete.',
    task: 'complaint review', choices: ['Document my account', 'Review the complaint with the team', 'Refer it for independent review'], difficulty: 63 },
  'difficult-client': { professions: ['law', 'accounting'], title: 'Difficult Client', prompt: 'A client asked me to omit a detail that could hurt their case.',
    task: 'professional disclosure review', choices: ['Explain the disclosure requirement', 'Consult a second reviewer', 'Withdraw from the matter'], difficulty: 63 },
  'legal-dispute': { professions: ['law'], title: 'Legal Dispute', prompt: 'The opposing side disputed the evidence in a case I was preparing.',
    task: 'evidence review', choices: ['Reassess the evidence', 'Review the file with counsel', 'Ask for an adjournment'], difficulty: 65 },
  'project-failure': { professions: ['software', 'engineering'], title: 'Project Failure', prompt: 'A late review flagged a problem in a project the team was ready to sign off.',
    task: 'failure investigation', choices: ['Investigate the cause', 'Bring in a second reviewer', 'Pause the project'], difficulty: 65 },
  'security-incident': { professions: ['software'], title: 'Security Incident', prompt: 'The support desk reported suspicious access to a work system.',
    task: 'defensive incident review', choices: ['Lead the incident review', 'Coordinate with the response team', 'Escalate to security'], difficulty: 66 },
  'research-breakthrough': { professions: ['academia'], title: 'Promising Research Result', prompt: 'A new set of results suggested a breakthrough, but the finding needed to hold up.',
    task: 'breakthrough verification', choices: ['Replicate the result', 'Request a peer review', 'Keep the finding preliminary'], difficulty: 64 },
  'academic-misconduct': { professions: ['academia', 'teaching'], title: 'Academic Misconduct', prompt: 'Someone flagged possible plagiarism in work I was responsible for reviewing.',
    task: 'academic integrity review', choices: ['Document what I found', 'Consult another educator', 'Refer it to the review panel'], difficulty: 62 },
  'ethical-dilemma': { professions: ['accounting', 'medicine', 'law', 'software', 'engineering', 'pharmacy'], title: 'Ethical Dilemma',
    prompt: 'I was being pressed to sign off on work before a required check was complete.',
    task: 'standards review', choices: ['Insist on completing the check', 'Get a second sign-off', 'Escalate the decision'], difficulty: 65 },
  'professional-award': { professions: ['medicine', 'law', 'dentistry', 'pharmacy', 'veterinary', 'nursing', 'software', 'engineering', 'accounting', 'teaching', 'academia'],
    title: 'Professional Award Nomination', prompt: 'My recent work was put forward for a professional award. The panel was asking for a submission.',
    task: 'award submission', choices: ['Submit my work', 'Share credit with the team', 'Decline the nomination'], difficulty: 69, award: true },
};

export const professionalEventDefinition: LifeEvent = {
  id: professionalEvent, ages: [18, 115], category: 'career', probability: 0, eligible: () => false, text: '',
  choices: professionalChoices.map((id) => ({ id, label: id, emoji: 'career', outcome: '', effects: {} })),
};
