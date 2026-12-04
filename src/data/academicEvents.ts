import type { AcademicDecisionId } from '../engine/academicTypes.ts';
import type { LifeEvent } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

type Option = readonly [string, string, Emoji];
const decision = (id: AcademicDecisionId, choices: readonly Option[]): LifeEvent => ({
  id, ages: [6, 115], category: 'school', probability: 0, eligible: () => false, text: '',
  choices: choices.map(([id, label, emoji]) => ({ id, label, emoji, outcome: '', effects: {} })),
});

export const academicEvents = [
  decision('academic-bullying', [
    ['report', 'Report to Teacher', 'guidance'], ['parents', 'Tell Parents', 'family'],
    ['stand-up', 'Stand Up for Myself', 'talk'], ['ignore', 'Ignore', 'decline'],
  ]),
  decision('academic-poor-grades', [
    ['help', 'Ask for Help', 'guidance'], ['study', 'Study More', 'study'], ['accept', 'Accept the Result', 'accept'],
  ]),
  decision('academic-attendance', [
    ['explain', 'Explain Myself', 'talk'], ['apologize', 'Apologize', 'support'], ['accept', 'Accept the Consequences', 'accept'],
  ]),
  decision('academic-competition', [
    ['participate', 'Participate', 'trophy'], ['decline', 'Decline', 'decline'],
  ]),
  decision('academic-probation', [
    ['improve', 'Improve Performance', 'study'], ['ignore', 'Ignore the Warning', 'decline'],
  ]),
];
