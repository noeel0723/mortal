import type { Job } from '../data/jobs.ts';
import { interviewChoices } from './careerTypes.ts';
import type { Industry } from './careerTypes.ts';
import { npcRandom } from './npcs.ts';
import type { Life } from './types.ts';

type Question = { prompt: string; answers: readonly [string, string, string] };
const industryQuestions: Record<Industry, Question> = {
  Retail: { prompt: 'A customer finds a different price on the shelf. How do you handle it?',
    answers: ['Check the shelf price and explain what I can do.', 'Call a colleague to handle the dispute.', 'Charge the register price without checking.'] },
  Hospitality: { prompt: 'An order is wrong and another table has been waiting. What do you do first?',
    answers: ['Confirm the mistake, arrange a correction and update both tables.', 'Correct the order before checking on the other table.', 'Wait for someone else to deal with it.'] },
  Administration: { prompt: 'Two teams need a report by the end of the day, but their requests conflict. How do you proceed?',
    answers: ['Confirm the decision needed and agree on priorities with both teams.', 'Finish the request I received first.', 'Send the same unfinished report to both teams.'] },
  Technology: { prompt: 'An update is followed by reports that a key feature stopped working. How would you respond?',
    answers: ['Reproduce the failure, document the impact and escalate with evidence.', 'Ask users to retry and check how many reports come in.', 'Assume the update is unrelated and close the reports.'] },
  Healthcare: { prompt: 'You notice a possible error in a record during a busy handover. What do you do?',
    answers: ['Verify the discrepancy and raise it through the handover procedure.', 'Flag the record for someone to review later.', 'Leave it alone because the team is busy.'] },
  Finance: { prompt: 'A ledger entry does not match the supporting document. What do you do?',
    answers: ['Reconcile the source records and document the discrepancy.', 'Set it aside until the next scheduled review.', 'Change the ledger so the totals agree.'] },
  Education: { prompt: 'A learner says they still do not understand after a lesson. How do you help?',
    answers: ['Find where they got stuck and explain it using a different example.', 'Give them the notes to review independently.', 'Tell them to keep up with the class.'] },
  Engineering: { prompt: 'The latest measurements differ from the design assumptions. What is your next step?',
    answers: ['Check the measurements and document the impact before proceeding.', 'Ask a teammate to recheck after the next milestone.', 'Proceed using the original values.'] },
  Legal: { prompt: 'You discover that a document could contradict the position your team is preparing. What do you do?',
    answers: ['Verify the source and brief the person responsible for the matter.', 'Add it to the file and wait for the next review.', 'Leave it out because it complicates the case.'] },
  'Creative & Media': { prompt: 'A client says the first draft misses the brief. What do you do?',
    answers: ['Ask for specific examples and confirm the changes before revising.', 'Prepare another draft based on my own interpretation.', 'Insist on delivering the original draft.'] },
};

const roleQuestions: Partial<Record<string, Question>> = {
  'peer-tutor': { prompt: 'A student keeps guessing at the same maths problem. How would you tutor them?',
    answers: ['Ask them to explain their steps and practise the part they missed.', 'Show the solution and give them a similar problem.', 'Give them the answer so we can move on.'] },
  'library-assistant': { prompt: 'A visitor needs a resource that the catalogue lists in another branch. What would you do?',
    answers: ['Check access options and help them request the resource.', 'Give them the address of the other branch.', 'Send them to search the shelves again.'] },
  professor: { prompt: 'A student challenges the evidence behind a claim in your seminar. How do you respond?',
    answers: ['Review the evidence with the class and explain its limitations.', 'Suggest they send the question after class.', 'Dismiss the objection and return to the lecture.'] },
  'it-support': { prompt: 'Several users cannot sign in after a maintenance window. What should you check first?',
    answers: ['Confirm the scope and check recent changes before choosing a fix.', 'Reset the first caller’s password and see if that helps.', 'Ask everyone to make a new account.'] },
};

export function interviewQuestion(life: Life, id: string, job: Job, employer: { name: string; culture: number }) {
  const random = npcRandom(life, `job-interview:${id}`, life.year);
  const approach: Question = employer.culture >= 70 ? {
    prompt: `${employer.name} values communication between teams. How would you hand over unfinished work?`,
    answers: ['Explain the current status, risks and who owns the next step.', 'Send my notes and ask them to reach out if needed.', 'Assume the next shift already knows what to do.'],
  } : {
    prompt: `${employer.name} has a busy week ahead. How would you handle two urgent tasks in this role?`,
    answers: ['Confirm the impact and deadlines, then communicate the order I’ll follow.', 'Complete the smaller task first and reassess.', 'Promise to finish both immediately.'],
  };
  const technical = roleQuestions[job.id] ?? industryQuestions[job.industry];
  const question = random.next() < .7 ? technical : approach;
  const options = question.answers.map((label, index) => ({ label, score: [15, 4, -12][index]!, position: random.next() }))
    .sort((a, b) => a.position - b.position).map(({ label, score }, index) => ({ label, score, id: interviewChoices[index]! }));
  return { prompt: question.prompt, options };
}
