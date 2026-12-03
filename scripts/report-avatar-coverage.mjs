import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createAppearanceCatalog } from '../src/engine/appearanceCatalog.ts';
import { avatarManifest, avatarTemplateFor } from '../src/portraits/avatarManifest.ts';
import { avatarCatalogChoices } from '../src/portraits/avatarCatalogQueries.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { portraitAgeStages } from '../src/portraits/portraitAge.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const destination = new URL('COVERAGE.md', root);
const paths = new Set(Object.values(avatarManifest.layers).flatMap(({ file, palette }) =>
  (palette?.variants ?? []).map((value) => avatarVariantFile(file, palette.family, value))));
const present = [...paths].filter((path) => existsSync(new URL(path, root)));
const bytes = present.reduce((total, path) => total + statSync(new URL(path, root)).size, 0);
const ids = (options) => options.map(({ id }) => `\`${id || '(none)'}\``).join(', ') || '—';
const active = createAppearanceCatalog((file) => existsSync(new URL(file, root)) ? file : undefined);
const retired = avatarAppearanceFields.flatMap(({ label, component, options }) => {
  if (!component) return [];
  const missing = options.filter(({ key }) => key && !active.supportedAnywhere(component, key));
  return missing.length ? [[label, missing]] : [];
});
function isPresent(templateId, group) {
  return !!group && Object.values(group).every((id) => {
    const asset = avatarManifest.layers[id];
    const upperBody = asset?.upperBody && avatarManifest.layers[asset.upperBody.asset];
    return asset?.templates.includes(templateId) && existsSync(new URL(asset.file, root)) &&
      (!asset.tuckedFile || existsSync(new URL(asset.tuckedFile, root))) &&
      (!asset.upperBody || (!!upperBody?.templates.includes(templateId) && existsSync(new URL(upperBody.file, root))));
  });
}
function basicOutfits(templateId, catalog) {
  return Object.entries(catalog.outfit ?? {}).filter(([id, group]) =>
    /^[0-4]$/.test(id) && group.outfit && group.collar && isPresent(templateId, group)).length;
}
function fittedHairCount(templateId, catalog) {
  return Object.entries(catalog.hair ?? {}).filter(([id, group]) => id !== 'Bald' && isPresent(templateId, group)).length;
}
function preparedAgeDetail(templateId, template) {
  const asset = avatarManifest.layers[template.aging];
  return asset?.slot === 'aging' && asset.palette?.family === 'skin' && asset.templates.includes(templateId) ?
    [asset.file, ...asset.palette.variants.map((variant) => avatarVariantFile(asset.file, 'skin', variant))]
      .filter((path) => existsSync(new URL(path, root))).length : 0;
}
const lines = [
  '# Avatar asset coverage', '',
  'Regenerate with `npm run avatars:coverage`. The values in the tables are existing Appearance IDs.', '',
  `${present.length} of ${paths.size} palette derivatives present (${(bytes / 1024 / 1024).toFixed(2)} MiB).`,
  'The six backgrounds are applied behind the layers as solid colors.', '',
  'The [cross-age audit](CROSS-AGE-COMPATIBILITY-AUDIT.md) describes age-specific choices, joint equipment dependencies, and generator coverage.', '',
  'The [NPC Appearance V2 audit](NPC-APPEARANCE-V2-AUDIT.md) compares fresh default generation under isolated eligibility. The [lifespan production release](LIFESPAN-PRODUCTION-RELEASE.md) records activation, offline and performance checks.', '',
  'Each PNG portrait requires compatible assets for its exact age and gender template. Unavailable stages, nonbinary characters, and unsupported combinations use the complete procedural portrait for their age.', '',
  '## Active web catalog policy', '',
  'These IDs have no usable mapping across the production templates. Legacy saves and the workbench still recognize them. Active screens also check the complete selected appearance and hide duplicate age-specific aliases. [Catalog cleanup audit](FINAL-CATALOG-CLEANUP-AUDIT.md).', '',
  '| Component | Retired IDs |', '| --- | --- |',
  ...retired.map(([label, options]) => `| ${label} | ${ids(options)} |`),
  '',
  '## Web template availability', '',
  '| Stage | Ages | Male | Female |',
  '| --- | --- | --- | --- |',
];
function cell(stage, gender) {
  const id = avatarTemplateFor(stage, gender);
  const template = avatarManifest.templates[id];
  if (!template) return `\`${id}\` · planned, no PNG artwork`;
  const base = avatarManifest.layers[template.base];
  const hasBase = base?.slot === 'head' && base.templates.includes(id) && existsSync(new URL(base.file, root));
  if (!avatarManifest.catalog[id] || !hasBase) return `\`${id}\` · registered, catalog or base incomplete`;
  if (stage === 'mature') return `\`${id}\` · [complete workbench](MATURE-TECHNICAL-VALIDATION.md), ${preparedAgeDetail(id, template)}/6 aging palettes · ${webAvatarTemplateSupport.includes(id) ? 'PNG for supported combinations' : 'procedural gameplay'}`;
  if (stage === 'elder') return `\`${id}\` · [complete workbench](ELDER-TECHNICAL-VALIDATION.md), ${preparedAgeDetail(id, template)}/6 aging palettes · ${webAvatarTemplateSupport.includes(id) ? 'PNG for supported combinations' : 'procedural gameplay'}`;
  if (stage === 'infant') return `\`${id}\` · ${basicOutfits(id, avatarManifest.catalog[id])} basic outfit · ${webAvatarTemplateSupport.includes(id) ? 'PNG for supported combinations' : 'procedural gameplay'}`;
  if (stage === 'teen' || stage === 'child') return `\`${id}\` · ${basicOutfits(id, avatarManifest.catalog[id])}/5 basic outfits · ${webAvatarTemplateSupport.includes(id) ? 'PNG for supported combinations' : 'procedural gameplay'}`;
  return `\`${id}\` · registered, ${webAvatarTemplateSupport.includes(id) ? 'PNG for supported combinations' : 'web opt-in pending'}`;
}
for (const [i, { id, label, from }] of portraitAgeStages.entries()) {
  const next = portraitAgeStages[i + 1];
  const ages = next ? `${from}–${next.from - 1}` : `${from}+`;
  lines.push(`| ${label} | ${ages} | ${cell(id, 'man')} | ${cell(id, 'woman')} |`);
}
lines.push('');
for (const [templateId, template] of Object.entries(avatarManifest.templates)) {
  const catalog = avatarManifest.catalog[templateId];
  if (!catalog) continue;
  const teen = templateId.startsWith('teen-');
  const child = templateId.startsWith('child-');
  const infant = templateId.startsWith('infant-');
  lines.push(`## ${template.label}`, '');
  if (/^(mature|elder)-/.test(templateId)) {
    const elder = templateId.startsWith('elder-');
    const stage = elder ? 'Elder' : 'Mature';
    const counts = ['eyes', 'eyebrows', 'nose', 'mouth'].map((slot) =>
      Object.values(catalog[slot] ?? {}).filter((group) => isPresent(templateId, group)).length);
    const shapes = counts.reduce((total, count) => total * count, 1);
    const styles = Object.values(catalog.hair ?? {}).filter((group) => isPresent(templateId, group)).length;
    const garments = Object.entries(catalog.outfit ?? {}).filter(([, group]) => isPresent(templateId, group));
    const basic = garments.filter(([choice]) => /^[0-4]$/.test(choice)).length;
    const runtimePaths = webAvatarRuntimeFiles(avatarManifest, [templateId]);
    const pigmentPaths = runtimePaths.filter((file) => /\.gray-[1-4]\.png$/.test(file));
    const pigmentPresent = pigmentPaths.filter((file) => existsSync(new URL(file, root))).length;
    const extra = runtimePaths.filter((file) => file.endsWith('.elder-gray-4.png') && existsSync(new URL(file, root))).length;
    const audit = elder ? '[integration audit](ELDER-INTEGRATION-AUDIT.md) and [technical validation](ELDER-TECHNICAL-VALIDATION.md)' :
      '[outfit audit](MATURE-OUTFIT-AUDIT.md) and [technical validation](MATURE-TECHNICAL-VALIDATION.md)';
    lines.push(`The Adult clean head and ${counts.reduce((total, count) => total + count, 0)} prepared Adult facial features retain their shared runtime IDs. Facial Calibration supports ${shapes} shapes.`,
      `The workbench shares ${styles} Adult hairstyles including Bald, for ${shapes * styles} facial and hairstyle combinations. ${pigmentPresent}/${pigmentPaths.length} shared gray pigment passes are present.${elder ? ` ${extra} Elder level-4 extension present.` : ''}`,
      `Complete ${stage} Avatar shares ${basic}/5 basic outfits and ${garments.length - basic} purchased choices, for ${styles * basic} basic outfit/hair pairings and ${shapes * styles * basic} complete basic shapes. See the ${audit}.`,
      `${preparedAgeDetail(templateId, template)}/6 prepared skin variants for the required aging layer.`, '');
  }
  if (infant) {
    const counts = ['eyes', 'eyebrows', 'nose', 'mouth'].map((slot) =>
      Object.values(catalog[slot] ?? {}).filter((group) => isPresent(templateId, group)).length);
    const faces = counts.reduce((total, count) => total * count, 1);
    const hair = Object.values(catalog.hair ?? {}).filter((group) => isPresent(templateId, group)).length;
    const outfits = basicOutfits(templateId, catalog);
    lines.push(`${counts.reduce((total, count) => total + count, 0)}/15 fitted or recovered features accompany the clean base. Facial Calibration supports ${faces} shape combinations.`,
      `Complete Infant Avatar combines ${hair} hairstyle choices and ${outfits} basic outfit with ${faces} faces for ${faces * hair * outfits} complete shape combinations. The workbench catalog references ${webAvatarRuntimeFiles(avatarManifest, [templateId]).length} runtime PNG paths including palettes.`,
      'See the [Infant technical validation](INFANT-TECHNICAL-VALIDATION.md) for seeded coverage, transition fixtures and the original activation gate, and the [facial audit](INFANT-FACIAL-AUDIT.md), [hairstyle audit](INFANT-HAIRSTYLE-AUDIT.md) and [outfit audit](INFANT-OUTFIT-AUDIT.md) for fitting measurements.', '');
  }
  if (child) {
    const features = ['eyes', 'eyebrows', 'nose', 'mouth'];
    const fitted = features.reduce((total, slot) => total + Object.values(catalog[slot] ?? {})
      .filter((group) => isPresent(templateId, group)).length, 0);
    const hair = fittedHairCount(templateId, catalog);
    lines.push(`${fitted}/15 fitted facial features accompany the clean base. Hairstyle Calibration adds ${hair} fitted styles and Bald, with independent facial choices and the existing palette values.`,
      `Complete Child Avatar has ${basicOutfits(templateId, catalog)}/5 fitted basics with body and collar PNGs. The workbench catalog references ${webAvatarRuntimeFiles(avatarManifest, [templateId]).length} runtime PNG paths including palettes.`,
      'See the [Child facial audit](CHILD-FACIAL-AUDIT.md), [Child hairstyle audit](CHILD-HAIRSTYLE-AUDIT.md), and [Child outfit audit](CHILD-OUTFIT-AUDIT.md) for source dependencies, measurements and visual limitations.', '');
  }
  if (teen) lines.push(
    'One clean base and 15 aligned facial feature PNGs, with five extra color variants per layer. The complete reference is separate.',
    `Facial Calibration supports all 192 facial shape combinations. Hairstyle Calibration supports ${Object.keys(catalog.hair ?? {}).length - 1} fitted styles and Bald. Complete Teen Avatar has ${basicOutfits(templateId, catalog)}/5 fitted basic outfits with separate body and front collar PNGs.`,
    `The registered catalog references ${webAvatarRuntimeFiles(avatarManifest, [templateId]).length} runtime PNG paths including palettes. ${webAvatarTemplateSupport.includes(templateId) ? 'Web gameplay enables complete supported combinations.' : 'The workbench is the available PNG renderer for this template.'}`,
    'See the [facial pixel audit](TEEN-FACIAL-AUDIT.md), [hairstyle audit](TEEN-HAIRSTYLE-AUDIT.md), [outfit audit](TEEN-OUTFIT-AUDIT.md), and [visual compatibility report](TEEN-VISUAL-COMPATIBILITY.md).', '',
  );
  lines.push(
    '| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |',
    '| --- | --- | --- | --- | --- |');
  for (const { label, component, options } of avatarAppearanceFields) {
    if (!component) continue;
    const rows = avatarCatalogChoices(templateId, component, (file) => existsSync(new URL(file, root)) ? file : undefined);
    const supported = (status) => rows.filter((row) => row.status === status && !row.issues.length);
    const exact = options.filter(({ key }) => key === undefined || supported('exact').some(({ requested }) => key === requested));
    const renderMapping = (status) => supported(status).map(({ requested, resolved }) => `${requested} → ${resolved}`).join(', ') || '—';
    const missing = options.filter(({ key }) => key && !['exact', 'substituted', 'represented'].some((status) =>
      supported(status).some(({ requested }) => key === requested)));
    lines.push(`| ${label} | ${ids(exact)} | ${renderMapping('substituted')} | ${renderMapping('represented')} | ${ids(missing)} |`);
  }
  lines.push('');
}
lines.push('## Palette files', '',
  '| Family | Original PNG color | Generated variants | Used by |',
  '| --- | --- | --- | --- |');
const paletteGroups = new Map();
for (const { label, palette, templates, slot } of Object.values(avatarManifest.layers)) {
  if (!palette) continue;
  const key = JSON.stringify(palette);
  const group = paletteGroups.get(key) ?? { ...palette, labels: [] };
  const teen = templates.some((id) => id.startsWith('teen-'));
  const child = templates.some((id) => id.startsWith('child-'));
  const infant = templates.some((id) => id.startsWith('infant-'));
  const hairstyle = slot === 'frontHair' || slot === 'backHair';
  const description = infant ? (hairstyle ? 'Infant fitted hairstyles' : 'Infant facial layers') :
    child ? (hairstyle ? 'Child fitted hairstyles' : 'Child facial layers') :
    teen ? (hairstyle ? 'Teen fitted hairstyles' : 'Teen facial layers') : label;
  if (!group.labels.includes(description)) group.labels.push(description);
  paletteGroups.set(key, group);
}
for (const { family, original, variants, labels } of paletteGroups.values()) {
  lines.push(`| ${family} | \`${original}\` | ${variants.map((value) => `\`${value}\``).join(', ')} | ${labels.join(', ')} |`);
}
if (present.length < paths.size) {
  lines.push('', 'Missing palette PNGs', '', ...[...paths].filter((path) => !present.includes(path)).map((path) => `- \`${path}\``));
}
lines.push('');
const report = lines.join('\n');
if (process.argv.includes('--check')) {
  if (!existsSync(destination) || readFileSync(destination, 'utf8').replaceAll('\r\n', '\n') !== report) {
    throw Error('Coverage report is outdated. Run npm run avatars:coverage.');
  }
} else {
  writeFileSync(destination, report);
}
