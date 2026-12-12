import { seededRandom } from './random.ts';
import type { Life } from './types.ts';

export type StoryTemplate = {
  id: string;
  text: string;
};

export type StoryTemplateOptions = {
  preferredIds?: readonly string[];
  recentWindow?: number;
  embedded?: boolean;
};

type PendingTemplate = { id: string; text: string };
const pendingTemplates = new WeakMap<Life, PendingTemplate>();

function hashSeed(life: Life, key: string, salt = 0) {
  let seed = life.seed ^ Math.imul(life.year, 0x9e3779b9) ^ Math.imul(salt, 0x85ebca6b);
  for (const letter of key) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return seed;
}

export function consumePendingTemplate(life: Life, text: string): string | undefined {
  const pending = pendingTemplates.get(life);
  if (!pending) return undefined;
  pendingTemplates.delete(life);
  if (text === pending.text || text.includes(pending.text)) return pending.id;
  return undefined;
}

/**
 * Selects a deterministic narrative template with stable template-ID anti-repetition.
 * Recognizes prior occurrences via JournalEntry.templateId (even when dynamic names,
 * scores, salaries, or locations change) and falls back to rendered-text matching
 * for legacy saves without templateId metadata.
 */
export function selectStoryTemplate(
  life: Life,
  key: string,
  templates: readonly StoryTemplate[],
  options: StoryTemplateOptions = {},
): StoryTemplate {
  if (!templates.length) return { id: key, text: '' };
  const idSet = new Set(templates.map((item) => item.id));
  const textToId = new Map(templates.map((item) => [item.text, item.id]));
  const recentWindow = options.recentWindow ?? 80;

  const allSeenIds: string[] = [];
  const recentSeenIds = new Set<string>();
  const recentStart = Math.max(0, life.journal.length - recentWindow);
  const embeddedScanStart = Math.max(0, life.journal.length - 200);

  for (let i = 0; i < life.journal.length; i++) {
    const entry = life.journal[i]!;
    let matchedId: string | undefined;
    if (entry.templateId && idSet.has(entry.templateId)) {
      matchedId = entry.templateId;
    } else if (textToId.has(entry.text)) {
      matchedId = textToId.get(entry.text);
    } else if (options.embedded && i >= embeddedScanStart) {
      const found = templates.find((item) => ` ${entry.text}`.includes(` ${item.text}`));
      if (found) matchedId = found.id;
    }
    if (matchedId) {
      allSeenIds.push(matchedId);
      if (i >= recentStart) recentSeenIds.add(matchedId);
    }
  }

  const everSeen = new Set(allSeenIds);
  const lastUsedId = allSeenIds.at(-1);
  const preferredSet = options.preferredIds?.length ? new Set(options.preferredIds) : undefined;

  const preferredUnseen = preferredSet
    ? templates.filter((item) => preferredSet.has(item.id) && !everSeen.has(item.id))
    : undefined;
  const unseen = templates.filter((item) => !everSeen.has(item.id));
  const notRecent = templates.filter((item) => !recentSeenIds.has(item.id));
  const notLast = templates.filter((item) => item.id !== lastUsedId);

  const pool = preferredUnseen?.length
    ? preferredUnseen
    : unseen.length
      ? unseen
      : notRecent.length
        ? notRecent
        : notLast.length
          ? notLast
          : templates;

  const seed = hashSeed(life, key, allSeenIds.length);
  const chosen = pool[seededRandom(seed).integer(0, pool.length - 1)] ?? templates[0]!;
  pendingTemplates.set(life, { id: chosen.id, text: chosen.text });
  return chosen;
}

export function pickStoryTemplate(
  life: Life,
  key: string,
  templates: readonly StoryTemplate[],
  options?: StoryTemplateOptions,
): string {
  return selectStoryTemplate(life, key, templates, options).text;
}

export function pickStory(
  life: Life,
  key: string,
  stories: readonly string[],
  match: boolean | { preferred?: readonly string[] } = false,
) {
  let seed = hashSeed(life, key);
  const options = new Set<string>(stories);
  const embedded = typeof match === 'object';
  const history = embedded ? life.journal.slice(-160) : life.journal;
  const previous = history.flatMap(({ text }) => {
    const story = options.has(text) ? text : embedded ?
      stories.find((item) => ` ${text}`.includes(` ${item}`)) : match ? stories.find((item) => text.startsWith(`${item} `)) : undefined;
    return story ? [story] : [];
  });
  if (embedded) seed ^= Math.imul(previous.length, 0x85ebca6b);
  const seen = new Set(previous);
  const unused = stories.filter((story) => !seen.has(story));
  const preferred = embedded ? match.preferred?.filter((story) => !seen.has(story)) : undefined;
  const pool = preferred?.length ? preferred : unused.length ? unused : stories.filter((story) => story !== previous.at(-1));
  return pool[seededRandom(seed).integer(0, pool.length - 1)] ?? stories[0]!;
}
