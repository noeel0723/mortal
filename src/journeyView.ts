import type { Category, JournalEntry, Life, Stat } from './engine/types.ts';
import { money, statLabels } from './i18n/en.ts';

export type JourneySignificance = 'routine' | 'meaningful' | 'milestone';

export type JourneyStatChange = {
  key: Stat | 'bank';
  label: string;
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
};

export type JourneyItem = {
  index: number;
  age: number;
  category: Category;
  text: string;
  significance: JourneySignificance;
  changes: JourneyStatChange[];
};

export type JourneyAgeGroup = {
  age: number;
  entries: JourneyItem[];
};

const milestoneEvents = new Set([
  'first-steps',
  'first-word',
  'graduation-photo',
]);

const transientPreDecisionEvents = new Set([
  'social-make-love',
  'social-contact-hookup',
  'social-threesome',
]);

const salarySettlementPattern = /^I received my (?:annual|prorated(?: final)?) .*salary from /;
const routineTaxPattern = /^(?:I paid income tax for the year\.|I paid tax in .+ on (?:rent and employment income|overseas rent|employment income) earned there\.|Foreign tax credits covered my remaining resident income tax\.)$/;
const livingCoveredText = 'I covered my living costs and annual obligations for the year.';
const studentLoanDeferredText = 'My existing student loan payments remain deferred while I continue full-time studies.';
const datingDiscoveryStubPattern = /^I discovered [^.]+\.$/;

const milestoneTextPatterns: readonly { categories?: readonly Category[]; pattern: RegExp }[] = [
  // Graduation & first school / university milestones
  { categories: ['school'], pattern: /^I (?:graduated from|earned my) / },
  // Career milestones (legacy fallback when templateId is absent)
  { categories: ['career'], pattern: /\b(?:promoted me to|was promoted to|promotion to|stepped up to .+ after making my case|approved my move up to)\b/i },
  { categories: ['career'], pattern: /\b(?:officially retired|retired from the workforce|entered retirement)\b/i },
  { categories: ['career'], pattern: /\b(?:was laid off|position was eliminated|ending my contract as|contract was terminated|dismissed me from my role)\b/i },
  // Marriage, childbirth, adoption, family loss
  { categories: ['family', 'community'], pattern: /^(?:I married |.+ and I (?:got married|married each other|tied the knot|made it official at our|exchanged vows|celebrated our marriage|celebrated our wedding))/i },
  { categories: ['family'], pattern: /^(?:.+ and I|I) (?:welcomed .+ into our family|adopted [^.]+\.)/ },
  { categories: ['family'], pattern: / was born and joined our family\.$/ },
  { categories: ['family', 'community', 'school', 'career'], pattern: /^(?:I lost .+ this year\. They died at age|I learned that .+ passed away at age)/ },
  // First home / independent living
  { categories: ['finance', 'life'], pattern: /^I (?:bought my first home,|moved into my first place of my own\.)/ },
  // Immigration & citizenship
  { categories: ['life'], pattern: /^(?:I became a citizen of |I moved from .+ to .+, .+\.|I became a permanent resident)/ },
  // Significant legal outcomes
  { categories: ['life', 'community'], pattern: /^(?:I began serving my sentence at |I left prison on parole|I finished serving my sentence|At .+, I was convicted and sentenced to |I attended .+ and was acquitted of )/ },
];

const meaningfulTextPatterns: readonly { categories?: readonly Category[]; pattern: RegExp }[] = [
  // Academic achievements, warnings, enrollment & transitions
  { categories: ['school'], pattern: /\b(?:Academic Excellence Award|Honor Roll|Academic Competition Award|scholarship|probation|repeated the year|repeat the year|dismissed|enrollment.*ended|enrolled in|started|transferred to|without meeting the graduation|Club President|Captain|Distinction)\b/i },
  // Career developments & transitions
  { categories: ['career'], pattern: /\b(?:merit raise|merit pay increase|raise request|raise my salary|salary negotiation|demot|reassigned me to|moved me down to|resigned|handed in my notice|stepped away from my job|Outstanding Performance|Professional Excellence|received an offer for|first day|started (?:my new role|work|working) as|employment ended)\b/i },
  // Meaningful financial developments & hardship
  { categories: ['finance'], pattern: /\b(?:finally paid off|repaid my .+ in full|paid off my .+ in full|could not cover|could only pay part|could not pay|missed two installments|Loan in Default|cleared all overdue|bought my first (?:car|motorcycle)|bought |sold |received a bonus|stayed vacant|sat vacant|could not contribute)\b/i },
  // Relationships, romance, family, pets
  { categories: ['family', 'community'], pattern: /\b(?:engaged|proposed|proposal|divorced|ended our relationship|relationship ended|broke up|reconcil|became (?:friends|close friends|best friends)|pregnant|lost the pregnancy|passed away|moved out|turned 18|agreed to buy me|moved into a rented place)\b/i },
  // Health turning points
  { categories: ['health'], pattern: /\b(?:diagnosed|recovered from|hospital|urgent care|surgery|remission|chronic|worsened|procedure)\b/i },
  // Relocation & legal
  { categories: ['life', 'community'], pattern: /\b(?:moved from .+ to |filed a formal|charge was filed|conviction|civil hearing|civil settlement|civil award|residence permit)\b/i },
];

export function formatJourneyChanges(changes: JournalEntry['changes']): JourneyStatChange[] {
  const result: JourneyStatChange[] = [];
  for (const [key, amount] of Object.entries(changes)) {
    if (key === 'energy' || typeof amount !== 'number' || !Number.isFinite(amount) || amount === 0) continue;
    if (key === 'bank') {
      const sign = amount > 0 ? '+' : '−';
      result.push({
        key: 'bank',
        label: 'Bank',
        text: `${sign}${money(Math.abs(amount))}`,
        tone: amount > 0 ? 'positive' : 'negative',
      });
      continue;
    }
    if (!Object.hasOwn(statLabels, key)) continue;
    const stat = key as Stat;
    const label = statLabels[stat];
    const sign = amount > 0 ? '+' : '−';
    const inverted = stat === 'stress';
    result.push({
      key: stat,
      label,
      text: `${label} ${sign}${Math.abs(amount)}`,
      tone: (inverted ? amount < 0 : amount > 0) ? 'positive' : 'negative',
    });
  }
  return result;
}

function shouldSuppressEntry(
  life: Life,
  entry: JournalEntry,
  index: number,
  firstSalaryIndex: number,
): boolean {
  const { category, text, event } = entry;

  // Routine automatic annual financial settlement boilerplate (details live in Finances & Ledger).
  if (category === 'finance') {
    if (text === livingCoveredText) return true;
    if (text === studentLoanDeferredText) return true;
    if (routineTaxPattern.test(text)) return true;
    if (salarySettlementPattern.test(text) && index !== firstSalaryIndex) return true;
  }

  // Transient pre-decision prompts once the decision is no longer active.
  if (event && transientPreDecisionEvents.has(event) && life.pending !== event) {
    return true;
  }

  // Transient dating-pool discovery stub once resolved by the player's pass/match outcome.
  if (category === 'community' && datingDiscoveryStubPattern.test(text)) {
    const isPendingDiscovery = life.pending === 'social-dating-discovery' && index === life.journal.length - 1;
    if (!isPendingDiscovery) return true;
  }

  return false;
}

type MilestoneStateAnchors = {
  weddingAges: Set<number>;
  graduationAges: Set<number>;
  childAges: Set<number>;
  emigrationAges: Set<number>;
  retirementAge: number | null;
  firstSalaryIndex: number;
  firstSchoolIndex: number;
  firstJobIndex: number;
};

function collectStateAnchors(life: Life): MilestoneStateAnchors {
  const birthYear = life.character.birthYear;
  const weddingAges = new Set<number>();
  for (const romance of life.social.romances) {
    if (romance.wedding !== null) weddingAges.add(romance.wedding - birthYear);
  }
  const graduationAges = new Set<number>();
  for (const qualification of life.academic.qualifications) {
    graduationAges.add(qualification.year - birthYear);
  }
  const childAges = new Set<number>();
  for (const child of Object.values(life.social.children)) {
    childAges.add(child.year - birthYear);
  }
  const emigrationAges = new Set<number>();
  for (const move of life.international?.moves ?? []) {
    emigrationAges.add(move.year - birthYear);
  }
  const retirementAge = life.career.retiredYear !== null ? life.career.retiredYear - birthYear : null;

  let firstSalaryIndex = -1;
  let firstSchoolIndex = -1;
  let firstJobIndex = -1;
  for (let index = 0; index < life.journal.length; index++) {
    const entry = life.journal[index]!;
    if (firstSalaryIndex === -1 && entry.category === 'finance' && salarySettlementPattern.test(entry.text)) {
      firstSalaryIndex = index;
    }
    if (firstSchoolIndex === -1 && entry.category === 'school' && /^I started /.test(entry.text)) {
      firstSchoolIndex = index;
    }
    if (
      firstJobIndex === -1 &&
      entry.category === 'career' &&
      (entry.templateId?.startsWith('career.first_day.') ||
        /\b(?:started my new role|first day as|first shift as|started working as|began working as)\b/i.test(entry.text))
    ) {
      firstJobIndex = index;
    }
    if (firstSalaryIndex !== -1 && firstSchoolIndex !== -1 && firstJobIndex !== -1) break;
  }

  return { weddingAges, graduationAges, childAges, emigrationAges, retirementAge, firstSalaryIndex, firstSchoolIndex, firstJobIndex };
}

function classifySignificance(
  life: Life,
  entry: JournalEntry,
  index: number,
  anchors: MilestoneStateAnchors,
): JourneySignificance {
  const { age, category, text, event, templateId, consequenceId } = entry;

  // Birth & Player Death are always major milestones.
  if (index === 0 && age === 0) return 'milestone';
  if (life.character.causeOfDeath && age === life.character.age && /^My life ended at age \d+\./.test(text)) {
    return 'milestone';
  }

  // First school enrollment, first job, and first salary are major milestones.
  if (index === anchors.firstSchoolIndex || index === anchors.firstJobIndex || index === anchors.firstSalaryIndex) {
    return 'milestone';
  }

  // Semantic event & template ID checks (primary source of truth).
  if (event && milestoneEvents.has(event)) return 'milestone';
  if (templateId) {
    if (
      templateId.startsWith('career.promotion.') ||
      templateId.startsWith('career.retire.') ||
      templateId.startsWith('career.layoff.') ||
      templateId.startsWith('career.dismissal.') ||
      templateId.startsWith('love.wedding.') ||
      templateId.startsWith('death.')
    ) {
      return 'milestone';
    }
    if (
      templateId.startsWith('career.first_day.') ||
      templateId.startsWith('career.raise.') ||
      templateId.startsWith('career.resign.') ||
      templateId.startsWith('career.demotion.') ||
      templateId.startsWith('love.propose.') ||
      templateId.startsWith('love.divorce.') ||
      templateId.startsWith('love.breakup.')
    ) {
      return 'meaningful';
    }
  }

  // State-anchored milestone verification (corroborates actual recorded life state).
  if (category === 'school' && anchors.graduationAges.has(age) && /^I (?:graduated from|earned my) /.test(text)) {
    return 'milestone';
  }
  if (category === 'community' && anchors.weddingAges.has(age) &&
    /^(?:I married |.+ and I (?:got married|married each other|tied the knot|made it official at our|exchanged vows|celebrated our marriage|celebrated our wedding))/i.test(text)) {
    return 'milestone';
  }
  if (category === 'family' && anchors.childAges.has(age) && /^(?:.+ and I|I) (?:welcomed .+ into our family|adopted [^.]+\.)/.test(text)) {
    return 'milestone';
  }
  if (category === 'career' && anchors.retirementAge === age && /\bretir/i.test(text)) {
    return 'milestone';
  }
  if (category === 'life' && anchors.emigrationAges.has(age) && /^I moved from .+ to .+, .+\./.test(text)) {
    return 'milestone';
  }

  // Semantic pattern checks for milestones (covers entries without templateId & legacy saves).
  for (const rule of milestoneTextPatterns) {
    if (rule.categories && !rule.categories.includes(category)) continue;
    if (rule.pattern.test(text)) return 'milestone';
  }

  // Delayed consequences and resolved major decisions carry meaningful weight.
  if (consequenceId) return 'meaningful';

  for (const rule of meaningfulTextPatterns) {
    if (rule.categories && !rule.categories.includes(category)) continue;
    if (rule.pattern.test(text)) return 'meaningful';
  }

  if (category === 'decision' && Object.values(entry.changes).some((value) => typeof value === 'number' && Math.abs(value) >= 3)) {
    return 'meaningful';
  }

  return 'routine';
}

/**
 * Builds the Journey presentation model from raw life.journal without mutating
 * or deleting any underlying Journal entries.
 */
export function buildJourneyTimeline(life: Life): JourneyAgeGroup[] {
  const maxAge = Math.max(0, life.character.age);
  const groups: JourneyAgeGroup[] = Array.from({ length: maxAge + 1 }, (_, age) => ({ age, entries: [] }));
  const anchors = collectStateAnchors(life);

  for (let index = 0; index < life.journal.length; index++) {
    const entry = life.journal[index]!;
    if (shouldSuppressEntry(life, entry, index, anchors.firstSalaryIndex)) continue;
    const clampedAge = Math.max(0, Math.min(maxAge, entry.age));
    const significance = classifySignificance(life, entry, index, anchors);
    groups[clampedAge]!.entries.push({
      index,
      age: clampedAge,
      category: entry.category,
      text: entry.text,
      significance,
      changes: formatJourneyChanges(entry.changes),
    });
  }

  return groups;
}

/**
 * Selects key turning points for Life Summary from the same significance model,
 * preserving chronological order and excluding Birth and End of Life.
 */
export function journeyTurningPoints(life: Life, limit = 4): JourneyItem[] {
  const timeline = buildJourneyTimeline(life);
  const lastIndex = life.journal.length - 1;
  const all = timeline.flatMap((group) => group.entries).filter((item) => {
    if (item.index === 0 && item.age === 0) return false;
    if (life.character.causeOfDeath && item.index === lastIndex && /^My life ended at age \d+\./.test(item.text)) {
      return false;
    }
    return true;
  });

  const milestones = all.filter((item) => item.significance === 'milestone');
  if (milestones.length >= limit) {
    return milestones.slice(-limit);
  }

  const picked = new Set(milestones.map((item) => item.index));
  const meaningful = all.filter((item) => item.significance === 'meaningful' && !picked.has(item.index));
  const combined = [...milestones, ...meaningful.slice(-(limit - milestones.length))];

  if (combined.length < limit) {
    const combinedIds = new Set(combined.map((item) => item.index));
    const fallback = all.filter((item) => (item.category === 'decision' || item.category === 'school') && !combinedIds.has(item.index));
    combined.push(...fallback.slice(-(limit - combined.length)));
  }

  return combined.sort((a, b) => a.index - b.index).slice(-limit);
}
