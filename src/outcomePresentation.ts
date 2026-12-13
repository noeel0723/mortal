import type { JournalEntry, ResultMeter } from './engine/types';
import type { ActivityResultBar } from './eventView';

const workoutTitles = new Set(['Exercise', 'Gym Workout', 'Home Workout', 'Jogging', 'Running', 'Swimming']);

const sentenceCaseTitleMap: Readonly<Record<string, string>> = {
  'Attempt Unsuccessful': 'Attempt unsuccessful',
  'Incident Recorded': 'Incident recorded',
  'How I Feel': 'How you feel',
  'Time With Everyone': 'Quality time',
  'Work Harder': 'Extra effort at work',
  'Raise Request': 'Raise request',
  'Job Rejection': 'Job application declined',
  'New Job': 'A new role',
  'Working Hours': 'Schedule updated',
  'Outstanding Performance': 'Outstanding performance',
  'Savings Deposit': 'Savings deposit',
  'Savings Withdrawal': 'Savings withdrawal',
  'Loan Application Declined': 'Loan application declined',
  'Loan Offer Declined': 'Loan offer declined',
  'Personal Loan Accepted': 'Personal loan accepted',
  'Loan in Default': 'Loan in default',
  'Loan Returned to Good Standing': 'Loan back in good standing',
  'Tuition Support Declined': 'Tuition support declined',
  'School Changed': 'A new school',
  'School Year Repeated': 'School year repeated',
  'Enrollment Terminated': 'Enrollment ended',
  'Academic Dismissal': 'Academic dismissal',
  'Application Submitted': 'Application submitted',
  'Adoption Application Closed': 'Adoption application closed',
  'No Suitable Profiles': 'No suitable matches',
  'No Mutual Match': 'No mutual match',
  'Mutual Match': 'Mutual match',
  'A Friendship Ended': 'A friendship ended',
  'A Confidence Shared': 'A confidence shared',
  'In Remembrance': 'In remembrance',
  'Maybe Another Time': 'Maybe another time',
  'Lesson Complete': 'Lesson complete',
  'Vehicle Returned': 'Vehicle returned',
  'Motorcycle Returned': 'Motorcycle returned',
  'A New Sibling': 'A new sibling',
  'A New Arrival': 'A new arrival',
  'Adoption Day': 'Adoption day',
  'Family Planning': 'Family planning',
  'Pregnancy Loss': 'Pregnancy loss',
  'After the Encounter': 'After the encounter',
  'Amateur Champion': 'Amateur champion',
  'Local Recognition': 'Local recognition',
  'A Public Performance': 'A public performance',
};

function primaryRelationshipDelta(bars?: readonly ActivityResultBar[]): number {
  const bar = bars?.find((item) => item.label === 'Relationship' || item.kind === 'score');
  return bar?.delta ?? 0;
}

export function formatOutcomeTitle(
  title: string,
  entry?: JournalEntry,
  meter?: ResultMeter,
  bars?: readonly ActivityResultBar[],
): string {
  switch (title) {
    case 'Library Visit': {
      if (entry?.category !== 'life') return 'At the library';
      if (entry.templateId === 'edu.publib.03') return 'Lost between the pages';
      if (entry.templateId === 'edu.publib.05') return 'A quiet read';
      if (entry.templateId === 'edu.publib.01' && (entry.changes.smarts ?? 0) > 0) return 'Walking encyclopedia';
      return (entry.changes.smarts ?? 0) > 0 ? 'Hungry for knowledge' : 'Time among the shelves';
    }
    case 'School Library Visit':
      return (entry?.changes.smarts ?? 0) > 0 || (meter?.change ?? 0) > 0
        ? 'Hungry for knowledge'
        : 'Among the school shelves';
    case 'Study Session':
      return (meter?.change ?? 0) > 0 ? 'Dedicated student' : 'Time with the books';
    case 'Meditate':
      return (entry?.changes.stress ?? 0) < 0 ? 'Peace of mind' : 'A moment of stillness';
    case 'Yoga':
      return (entry?.changes.stress ?? 0) < 0 || (entry?.changes.health ?? 0) > 0
        ? 'Balanced and centered'
        : 'A quiet stretch';
    case 'A Walk Outside':
      return (entry?.changes.happiness ?? 0) > 0 || (entry?.changes.stress ?? 0) < 0
        ? 'Fresh air'
        : 'A quiet walk';
    case 'Time to Rest':
      return (entry?.changes.energy ?? 0) > 0 || (entry?.changes.stress ?? 0) < 0
        ? 'Well rested'
        : 'A moment to rest';
    case 'Spend Time':
    case 'Spend Time Together': {
      const delta = primaryRelationshipDelta(bars);
      if (delta > 0) return 'Quality time';
      if (delta < 0) return 'An awkward outing';
      return 'Time together';
    }
    case 'Conversation':
    case 'Talk': {
      const delta = primaryRelationshipDelta(bars);
      if (delta > 0) return 'Good conversation';
      if (delta < 0) return 'An awkward encounter';
      return 'Catching up';
    }
    default: {
      if (workoutTitles.has(title)) {
        if ((entry?.changes.athleticism ?? 0) > 0) return 'Stronger than yesterday';
        if ((entry?.changes.health ?? 0) > 0) return 'Breaking a sweat';
        return 'Time to move';
      }
      return sentenceCaseTitleMap[title] ?? title;
    }
  }
}

const romanNumeralLead = /\b(?:type|stage|grade|level|part|chapter|war|act|class|division|tier|phase|episode|volume|book|section|series|generation|mark|model|king|queen|prince|pope|emperor|charles|elizabeth|henry|george|louis|philip|richard|edward|james|william|peter|paul|john|alexander|nicholas|catherine|frederick|francis|leo|pius|benedict|gregory|innocent|urban)\s+$/i;
const nounMineLead = /\b(?:a|an|the|coal|gold|salt|iron|copper|silver|diamond|land|strip|open)\s+$/i;
const sentenceStartPattern = /(?:^|[.!?…]["”']?\s+|:\s+|\n\s*)$/;

function isSentenceStart(prefix: string, source: string, offset: number): boolean {
  return sentenceStartPattern.test(prefix + source.slice(0, offset));
}

function adaptSegmentToSecondPerson(segment: string, prefix: string): string {
  let out = segment;

  out = out.replace(/\bI([’'])m\b/g, (_, quote: string, offset: number, source: string) =>
    `${isSentenceStart(prefix, source, offset) ? 'You' : 'you'}${quote}re`);
  out = out.replace(/\bI([’'])(ve|d|ll)\b/g, (_, quote: string, suffix: string, offset: number, source: string) =>
    `${isSentenceStart(prefix, source, offset) ? 'You' : 'you'}${quote}${suffix}`);
  out = out.replace(/\bI am\b/g, (_, offset: number, source: string) =>
    isSentenceStart(prefix, source, offset) ? 'You are' : 'you are');
  out = out.replace(/\bam I\b/g, 'are you');
  out = out.replace(/\bI wasn([’'])t\b/g, (_, quote: string, offset: number, source: string) =>
    `${isSentenceStart(prefix, source, offset) ? 'You' : 'you'} weren${quote}t`);
  out = out.replace(/\bI was\b/g, (_, offset: number, source: string) =>
    isSentenceStart(prefix, source, offset) ? 'You were' : 'you were');
  out = out.replace(/\bwas I\b/g, 'were you');

  out = out.replace(/\bI\b/g, (match: string, offset: number, source: string) => {
    const before = (prefix + source.slice(0, offset)).slice(-24);
    if (romanNumeralLead.test(before)) return match;
    return isSentenceStart(prefix, source, offset) ? 'You' : 'you';
  });

  out = out.replace(/\bMyself\b/g, 'Yourself').replace(/\bmyself\b/g, 'yourself');
  out = out.replace(/\bMy\b/g, 'Your').replace(/\bmy\b/g, 'your');
  out = out.replace(/\bMe\b/g, 'You').replace(/\bme\b/g, 'you');
  out = out.replace(/\b(Mine|mine)\b/g, (match: string, _word: string, offset: number, source: string) => {
    const before = (prefix + source.slice(0, offset)).slice(-20);
    if (nounMineLead.test(before)) return match;
    return match === 'Mine' ? 'Yours' : 'yours';
  });

  return out;
}

/**
 * Presentation-only helper that adapts first-person Journal prose to natural
 * second-person Outcome Popup descriptions without mutating stored Journal data.
 */
export function formatOutcomeDescription(text: string): string {
  if (!text) return text;
  const parts = text.split(/("[^"]*"|“[^”]*”)/g);
  let prefix = '';
  return parts
    .map((part, index) => {
      const result = index % 2 === 1 ? part : adaptSegmentToSecondPerson(part, prefix);
      prefix += result;
      return result;
    })
    .join('');
}
