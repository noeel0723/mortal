import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { styleItems } from '../src/data/personalStyle.ts';
import { appearanceOptions, generateAppearance } from '../src/engine/appearance.ts';
import { avatarVisualRules } from '../src/portraits/avatarCompatibility.ts';
import { avatarManifest, hairstyleReviewedForTeenOutfit } from '../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { teenOutfitFrames } from '../src/portraits/teenOutfitFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const destination = new URL('TEEN-VISUAL-COMPATIBILITY.md', root);
const cache = new Map();
function fromDisk(file) {
  if (!cache.has(file)) cache.set(file, existsSync(new URL(file, root)));
  return cache.get(file) ? file : undefined;
}

const templates = [['teen-male', 'man'], ['teen-female', 'woman']];
const samples = 2000;
const increment = (counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1);
const code = (value) => '`' + value + '`';
const show = (values) => values.map(code).join(', ') || '—';
const lines = [
  '# Teen visual compatibility and production readiness', '',
  'Regenerate with `node scripts/report-teen-visual-compatibility.mjs`. The [garment audit](TEEN-OUTFIT-AUDIT.md) lists source geometry, all fitting parameters, neckline masks and runtime frames.', '',
  '## Basic outfit and hair review', '',
  'Each review is tied to a template, exact fitted hair ID and basic outfit index. Every listed pairing was inspected in the Vite workbench at 144 px with Honey / skin 1 and Ink / skin 6, using one-based skin labels. Bare heads isolate the collars for 1:1 inspection. The browser regression also renders 44 and 36 px portraits. Different wardrobes and future garment revisions require fresh review.', '',
];
for (const [id] of templates) {
  const styles = Object.keys(avatarManifest.catalog[id].hair);
  lines.push('### ' + avatarManifest.templates[id].label, '',
    '| Basic | ' + styles.join(' | ') + ' |',
    '| --- | ' + styles.map(() => '---').join(' | ') + ' |');
  for (const [index, { label }] of Object.entries(teenOutfitFrames[id])) {
    const statuses = styles.map((style) => hairstyleReviewedForTeenOutfit(id, index, style) ? 'Checked' : 'Pending');
    lines.push('| ' + index + ' · ' + label + ' | ' + statuses.join(' | ') + ' |');
  }
  lines.push('');
}

lines.push('## Visual mappings', '',
  'The strict scene resolver checks exact mappings first. An explicit rule can substitute an approved hairstyle using fitted layers and the saved hair color. An exact entry with corrupt metadata, a missing file, or a failed decode retains whole-portrait fallback. No cosmetic omission is approved. Head anatomy, skin, eyes, nose, mouth, eyebrows and equipped items always require their own representation.', '',
  '| Template | Requested hairstyle | Fitted art | Reason |', '| --- | --- | --- | --- |');
for (const [id] of templates) {
  for (const [requested, rule] of Object.entries(avatarVisualRules[id]?.hair ?? {})) {
    lines.push('| ' + id + ' | ' + requested + ' | ' + rule.substitute + ' | ' + rule.reason + ' |');
  }
}
lines.push('');
for (const [id] of templates) {
  const hair = avatarManifest.catalog[id].hair;
  const unresolved = appearanceOptions.hair.values.filter((style) => !Object.hasOwn(hair, style) && !Object.hasOwn(avatarVisualRules[id]?.hair ?? {}, style));
  lines.push('- ' + id + ' unresolved · ' + show(unresolved));
}
lines.push('',
  'Rejected fits include Long → Two-Tone Long Layers, which changes loose strand shape and adds a permanent streak pattern, and Tied → Ponytail, which changes the original short tied silhouette and tail length. Shaved → Buzz Cut leaves a fuller scalp silhouette. Curly Hair, Pompadour and Braided Hair lack a similarly textured or shaped fit. Assets fitted only to the other template require their own anatomy review.', '',
  '## Deterministic generated appearances', '',
  'The sample uses seeds 1–' + samples + ' for each row. It calls the unchanged generator with identity `player` or `npc:<seed>`. The resolver is isolated at age 15 with the corresponding template temporarily passed as a test argument. Files are checked against local registered assets. Live Teen eligibility remains ' + (templates.some(([id]) => webAvatarTemplateSupport.includes(id)) ? 'enabled' : 'disabled') + '.',
  'The sample measures automatic Appearance values. It does not simulate salon choices, equipped cosmetics, owned wardrobe items or browser decode failures.', '',
  '| Template | Identity | Samples | Exact PNG | Substitute PNG | Procedural | Fallback reasons (counts) |',
  '| --- | --- | ---: | ---: | ---: | ---: | --- |');
for (const [id, gender] of templates) {
  for (const identity of ['player', 'NPC']) {
    let exact = 0;
    let substituted = 0;
    const failures = new Map();
    for (let seed = 1; seed <= samples; seed++) {
      const appearance = generateAppearance(seed, identity === 'player' ? identity : 'npc:' + seed);
      const result = resolvePlayableAvatar(appearance, 15, gender, fromDisk, avatarManifest, [id]);
      if (result.mode === 'png') {
        if (result.scene.compatibility?.some(({ status }) => status === 'substituted')) substituted++;
        else exact++;
      } else {
        for (const reason of result.issues) increment(failures, reason);
      }
    }
    const reasons = [...failures].sort(([a], [b]) => a.localeCompare(b)).map(([reason, count]) => reason + ' (' + count + ')').join('<br>');
    lines.push('| ' + [id, identity, samples, exact, substituted, samples - exact - substituted, reasons || '—'].join(' | ') + ' |');
  }
}

lines.push('', '## Wardrobe and optional cosmetic readiness', '',
  'Equipped purchased wardrobe selections remain separate from the basic indices. The basic outfit representation cannot replace an equipped purchase. Ownership and equipped IDs survive fallback and reload.', '',
  '| Component | Unresolved choices | Next fitting policy |', '| --- | --- | --- |');
const reuse = {
  hat: 'Adapt Adult headwear to Teen crown and review each brim against fitted hair.',
  glasses: 'Fit existing frames to Teen bridge and pupil spans. Preserve prescription eyewear throughout.',
  ear: 'Fit Adult jewelry to Teen earlobes and check ear coverage per hairstyle.',
  neck: 'Fit chains against each garment opening. Garments that conceal a chain need explicit occlusion.',
  makeup: 'Recalibrate Adult face paint to Teen anatomy and inspect across skin tones.',
  freckles: 'Fit Teen-specific marks. Treat any proposed temporary omission as a separate explicit decision.',
  beard: 'Inspect age-appropriate Adult art for quality. Dedicated derivatives may be needed for Teen jaw contours.',
  tattoo: 'Fit existing face or neck art individually. Shoulder art needs age-specific upper-body geometry.',
  piercing: 'Fit Adult piercing artwork to Teen landmarks and check ear covers.',
};
for (const { component, label, options } of avatarAppearanceFields) {
  if (!Object.hasOwn(reuse, component)) continue;
  const missing = options.filter(({ key }) => key !== undefined &&
    templates.some(([id]) => !Object.hasOwn(avatarManifest.catalog[id][component] ?? {}, key)));
  if (missing.length) lines.push('| ' + label + ' | ' + show(missing.map(({ id }) => id)) + ' | ' + reuse[component] + ' Strict fallback today. |');
}
const wardrobe = Object.entries(styleItems).filter(([, item]) => item.slot === 'outfit').map(([id]) => id);
lines.push('| Equipped wardrobe | ' + show(wardrobe) + ' | Retain fallback until the exact garment is fitted. Open garments require dedicated Teen upper-body art and garment-specific apertures. |');

lines.push('', '## Web activation checklist', '',
  '1. Review the five fitted garments per template and agree on a fallback target for the generated hairstyles still missing. Prioritize exact or shape-faithful Long and Tied fits, then Teen bridge alignment for prescription frames and crown alignment for headwear.',
  '2. Review the shared resolver in `src/portraits/avatarScene.ts` and explicitly enable the approved Teen templates in `webAvatarTemplateSupport`. Remove the matching production asset exclusions in `web/avatarSources.ts` only for approved assets. Inspect build output and the offline precache in `vite.config.ts` and `web/offline.js`, including version changes and a cold offline launch.',
  '3. Exercise the common `web/portraits.tsx` and `web/avatarPng.tsx` paths in character headers, My Profile, relationships, Personal Style and wardrobe previews. Use the fitted basic outfit names where the web Personal Style and wardrobe previews show PNG artwork. Verify that network errors, corrupt files and unsupported equipped pieces switch the entire portrait to procedural rendering.',
  '4. Test custom creation and seeded creation (`src/engine/create.ts`), NPC generation (`appearance.ts`, `npcs.ts`, school, workplace and library), age transitions at 12 and 18, and save/reload (`src/database/codec.ts`). Check that stored appearance, hair color, accessories, and wardrobe ownership survive every transition. Recheck Adult, nonbinary and unsupported-age portraits.',
  '',
  'Basic outfit readiness covers ten silhouettes at the reviewed hair pairings. Purchased garments, equipped cosmetics, and unresolved hairstyles still need explicit support or complete procedural fallback. Garments exposing more than the clean neck require supplied `body_teen_male_upper.png` or `body_teen_female_upper.png` with a measured neckline. No gameplay allowlist or save changes are required for this development phase.', '',
);
const report = lines.join('\n');
if (process.argv.includes('--check')) {
  if (!existsSync(destination) || readFileSync(destination, 'utf8').replaceAll('\r\n', '\n') !== report) {
    throw Error('Teen visual compatibility report is out of date.');
  }
} else {
  writeFileSync(destination, report);
}
