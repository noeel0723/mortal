import { activeGender } from '../src/engine/appearance.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import type { Gender } from '../src/engine/types.ts';
import { avatarManifest, avatarTemplateFor, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarOutfitContext } from '../src/portraits/avatarManifest.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarSource } from '../src/portraits/avatarScene.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';

/** Select a complete web portrait without changing the character's stored Appearance. */
export function resolveWebPortrait<T>(appearance: Appearance, age: number, gender: Gender, sourceFor: AvatarSource<T>, context?: AvatarOutfitContext) {
  const visualGender = activeGender(0, 'legacy-web-portrait', gender);
  const stage = portraitAge(age);
  const templateId = avatarTemplateFor(stage, visualGender)!;
  const resolve = (visible: Appearance) => {
    const dressed = resolvePlayableAvatar(visible, age, visualGender, sourceFor, avatarManifest, webAvatarTemplateSupport, undefined, context);
    if (context && dressed.mode !== 'png' && dressed.issues.some((issue) => /Missing PNG: .*_(?:police|judge_robe|prison_uniform)\.png/.test(issue))) {
      return resolvePlayableAvatar(visible, age, visualGender, sourceFor, avatarManifest, webAvatarTemplateSupport);
    }
    return dressed;
  };
  const original = resolve(appearance);
  if (original.mode === 'png') return { ...original, adapted: false };

  const defaults = stage === 'infant' || visualGender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults;
  const unavailable = new Set(original.preview?.compatibility?.filter(({ status }) =>
    status === 'unresolved' || status === 'invalid-asset' || status === 'conditional').map(({ component }) => component));
  const wear = { ...appearance.wear };
  const { accessories } = appearance;
  if (unavailable.has('outfit')) delete wear.outfit;
  if (unavailable.has('hat')) delete wear.hat;
  if (unavailable.has('glasses')) delete wear.glasses;
  if (unavailable.has('ear')) delete wear.ear;
  if (unavailable.has('neck')) delete wear.neck;
  const visible: Appearance = {
    ...appearance,
    wear,
    accessories: accessories && {
      ...accessories,
      hat: unavailable.has('hat') ? 'None' : accessories.hat,
      glasses: unavailable.has('glasses') ? 'None' : accessories.glasses,
    },
    hair: unavailable.has('hair') ? defaults.hair : appearance.hair,
    eyes: unavailable.has('eyes') ? defaults.eyes : appearance.eyes,
    eyebrows: unavailable.has('eyebrows') ? 'Classic' : appearance.eyebrows,
    nose: unavailable.has('nose') ? defaults.nose : appearance.nose,
    mouth: unavailable.has('mouth') ? defaults.mouth : appearance.mouth,
    beard: unavailable.has('beard') ? undefined : appearance.beard,
    makeup: unavailable.has('makeup') ? undefined : appearance.makeup,
    freckles: unavailable.has('freckles') ? undefined : appearance.freckles,
    tattoo: unavailable.has('tattoo') ? undefined : appearance.tattoo,
    piercing: unavailable.has('piercing') ? undefined : appearance.piercing,
  };

  const adapted = resolve(visible);
  if (adapted.mode === 'png') return { ...adapted, adapted: true };

  if (unavailable.has('outfit')) {
    const basic = resolve({ ...visible, outfit: 0 });
    if (basic.mode === 'png') return { ...basic, adapted: true };
  }

  const safe = resolve({ ...defaults, skin: appearance.skin, hairColor: appearance.hairColor, eyeColor: appearance.eyeColor,
    background: appearance.background, dyed: appearance.dyed });
  if (safe.mode === 'png') return { ...safe, adapted: true };

  const neutral = resolve(defaults);
  return neutral.mode === 'png' ? { ...neutral, adapted: true } : { mode: 'fallback-image' as const, templateId };
}
