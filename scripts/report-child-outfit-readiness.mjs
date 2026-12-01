import { existsSync, statSync } from 'node:fs';
import { generateAppearance } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const templates = [['child-male', 'man'], ['child-female', 'woman']];
const paths = webAvatarRuntimeFiles(avatarManifest, templates.map(([id]) => id));
const missing = paths.filter((file) => !existsSync(new URL(file, root)));
const childPngBytes = paths.filter((file) => !missing.includes(file))
  .reduce((bytes, file) => bytes + statSync(new URL(file, root)).size, 0);
const production = webAvatarRuntimeFiles();
console.log(JSON.stringify({ childPaths: paths.length, childPngBytes, missing, productionOverlap: paths.filter((path) => production.includes(path)),
  productionTemplates: webAvatarTemplateSupport }, null, 2));
for (const [id, gender] of templates) {
  const totals = { exact: 0, substituted: 0, procedural: 0 };
  const fallbackHair = {};
  for (let seed = 0; seed < 2000; seed++) {
    const appearance = generateAppearance(seed, 'child-readiness:' + id + ':' + seed);
    const result = resolvePlayableAvatar(appearance, 7, gender,
      (file) => existsSync(new URL(file, root)) ? file : undefined, avatarManifest, [id]);
    if (result.mode === 'png') {
      totals[result.scene.compatibility?.some(({ status }) => status === 'substituted') ? 'substituted' : 'exact']++;
    } else {
      totals.procedural++;
      if (result.preview?.compatibility?.some(({ component, status }) => component === 'hair' && status === 'unresolved')) {
        fallbackHair[appearance.hair] = (fallbackHair[appearance.hair] ?? 0) + 1;
      }
    }
  }
  console.log(JSON.stringify({ id, samples: 2000, totals, fallbackHair }, null, 2));
}
