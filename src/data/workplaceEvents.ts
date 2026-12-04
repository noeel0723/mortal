import { workplaceEventIds } from '../engine/careerTypes.ts';
import type { WorkplaceEventId } from '../engine/careerTypes.ts';
import type { LifeEvent } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

type Choice = readonly [id: string, label: string, icon: Emoji];
export const workplaceEventCatalog = {
  'workplace-bullying': { title: 'Workplace Bullying', choices: [['report', 'Report', 'files'], ['confront', 'Confront', 'talk'], ['ignore', 'Ignore', 'decline']] },
  'workplace-workload': { title: 'Heavy Workload', choices: [['accept', 'Accept', 'accept'], ['negotiate', 'Negotiate', 'talk'], ['refuse', 'Refuse', 'decline']] },
  'workplace-assignment': { title: 'Difficult Assignment', choices: [['alone', 'Handle Alone', 'work'], ['help', 'Ask for Help', 'support']] },
  'workplace-conflict': { title: 'Co-worker Conflict', choices: [['resolve', 'Resolve', 'talk'], ['report', 'Report', 'files'], ['ignore', 'Ignore', 'decline']] },
  'workplace-recognition': { title: 'Professional Recognition', choices: [['accept', 'Accept', 'accept'], ['share', 'Share Credit', 'trophy']] },
  'workplace-gossip': { title: 'Workplace Gossip', choices: [['participate', 'Participate', 'talk'], ['avoid', 'Avoid', 'decline']] },
  'workplace-unfair': { title: 'Unfair Treatment', choices: [['discuss', 'Discuss', 'talk'], ['complaint', 'File Complaint', 'files'], ['accept', 'Accept', 'accept']] },
  'workplace-outing': { title: 'Team Outing', choices: [['attend', 'Attend', 'together'], ['decline', 'Decline', 'decline']] },
} as const satisfies Record<WorkplaceEventId, { title: string; choices: readonly Choice[] }>;

export const workplaceEvents: LifeEvent[] = workplaceEventIds.map((id) => ({ id, ages: [16, 115], category: 'career', probability: 0,
  eligible: () => false, text: '', choices: workplaceEventCatalog[id].choices.map(([id, label, emoji]) => ({ id, label, emoji, outcome: '', effects: {} })) }));
