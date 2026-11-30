import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const destination = new URL('COVERAGE.md', root);
const paths = new Set(Object.values(avatarManifest.layers).flatMap(({ file, palette }) =>
  (palette?.variants ?? []).map((value) => avatarVariantFile(file, palette.family, value))));
const present = [...paths].filter((path) => existsSync(new URL(path, root)));
const bytes = present.reduce((total, path) => total + statSync(new URL(path, root)).size, 0);
const ids = (options) => options.map(({ id }) => `\`${id || '(none)'}\``).join(', ') || '—';
const lines = [
  '# Avatar asset coverage', '',
  'Regenerate with `npm run avatars:coverage`. The values in the tables are existing Appearance IDs.', '',
  `${present.length} of ${paths.size} palette derivatives present (${(bytes / 1024 / 1024).toFixed(2)} MiB).`,
  'The six backgrounds are applied behind the layers as solid colors.', '',
  'Adult male gameplay uses the modular renderer from age 18 through 44 when every selected part is available.',
  'Adult female web gameplay uses the modular renderer from age 18 through 44 for supported combinations. Fourteen outfits are available. Five fitted garments load the upper body and its selected skin tone.',
  'Nonbinary, other age-stage and unsupported appearances use the complete procedural portrait.', '',
];
for (const [templateId, catalog] of Object.entries(avatarManifest.catalog)) {
  lines.push(`## ${avatarManifest.templates[templateId].label}`, '',
    '| Component | PNG-ready or intentionally bare | Missing artwork |',
    '| --- | --- | --- |');
  for (const { label, component, options } of avatarAppearanceFields) {
    if (!component) continue;
    const available = options.filter(({ key }) => key === undefined || (catalog[component]?.[key] &&
      Object.values(catalog[component][key]).every((id) => {
        const asset = avatarManifest.layers[id];
        const upperBody = asset?.upperBody && avatarManifest.layers[asset.upperBody.asset];
        return asset?.templates.includes(templateId) && existsSync(new URL(asset.file, root)) &&
          (!asset.tuckedFile || existsSync(new URL(asset.tuckedFile, root))) &&
          (!asset.upperBody || (!!upperBody?.templates.includes(templateId) && existsSync(new URL(upperBody.file, root))));
      })));
    lines.push(`| ${label} | ${ids(available)} | ${ids(options.filter((option) => !available.includes(option)))} |`);
  }
  lines.push('');
}
lines.push('## Palette files', '',
  '| Family | Original PNG color | Generated variants | Used by |',
  '| --- | --- | --- | --- |');
const paletteGroups = new Map();
for (const { label, palette } of Object.values(avatarManifest.layers)) {
  if (!palette) continue;
  const key = JSON.stringify(palette);
  const group = paletteGroups.get(key) ?? { ...palette, labels: [] };
  group.labels.push(label);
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
