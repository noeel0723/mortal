import { seededRandom } from './random.ts';
import type { Life } from './types.ts';

export function pickStory(life: Life, key: string, stories: readonly string[], match: boolean | { preferred?: readonly string[] } = false) {
  let seed = life.seed ^ Math.imul(life.year, 0x9e3779b9);
  for (const letter of key) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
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
