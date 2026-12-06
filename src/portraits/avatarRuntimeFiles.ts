import { avatarManifest } from './avatarManifest.ts';
import { elderGrayPigmentFile, grayPigmentFile } from './avatarHairPigmentation.ts';
import type { AvatarManifest } from './avatarManifest.ts';
import { avatarVariantFile } from './avatarPalettes.ts';
import { webAvatarTemplateSupport } from './avatarScene.ts';
import type { AvatarTemplateSupport } from './avatarScene.ts';

export function webAvatarRuntimeFiles(
  manifest: AvatarManifest = avatarManifest, templates: AvatarTemplateSupport = webAvatarTemplateSupport,
) {
  const files = new Set<string>();
  for (const templateId of templates) {
    const template = manifest.templates[templateId];
    const catalog = manifest.catalog[templateId];
    if (!template || !catalog) continue;
    const layers = new Set([template.base]);
    for (const group of Object.values(template.contextualOutfits ?? {})) {
      for (const id of Object.values(group)) layers.add(id);
    }
    if (template.aging) layers.add(template.aging);
    for (const choices of Object.values(catalog)) {
      for (const group of Object.values(choices)) for (const id of Object.values(group)) layers.add(id);
    }
    for (const id of layers) {
      const asset = manifest.layers[id];
      if (!asset?.templates.includes(templateId)) continue;
      files.add(asset.file);
      if (asset.tuckedFile) files.add(asset.tuckedFile);
      if (asset.upperBody) layers.add(asset.upperBody.asset);
      if (asset.palette) for (const variant of asset.palette.variants) {
        files.add(avatarVariantFile(asset.file, asset.palette.family, variant));
      }
      if (template.hairPigmentation) for (const [level] of asset.grayPigment ?? []) {
        files.add(grayPigmentFile(id, level));
      }
      if (template.hairPigmentation && template.elderGray4?.[id]) files.add(elderGrayPigmentFile(id));
    }
  }
  return [...files].sort();
}
