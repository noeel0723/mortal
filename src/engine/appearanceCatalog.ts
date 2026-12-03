import { avatarCatalogChoices, lifespanAvatarTemplates, lifespanPhysicalTraits } from '../portraits/avatarCatalogQueries.ts';
import { avatarManifest, avatarTemplateFor } from '../portraits/avatarManifest.ts';
import type { AvatarComponent } from '../portraits/avatarManifest.ts';
import { avatarComponentChoices, resolvePlayableAvatar, webAvatarTemplateSupport } from '../portraits/avatarScene.ts';
import { portraitAge } from '../portraits/portraitAge.ts';
import { applyAccessories, creationAppearance, hasVisionPrescription, mergeAppearance, validFace } from './appearance.ts';
import type { Appearance, AppearanceChoices } from './appearance.ts';
import { stylePreview } from './personalStyle.ts';
import type { StyleAction } from './personalStyle.ts';
import { cosmeticPreview, findProcedure } from './plasticSurgery.ts';
import type { CosmeticTarget } from './plasticSurgery.ts';
import type { Action, Life, ProfileInput } from './types.ts';

type Context = Pick<Life['character'], 'age' | 'gender'>;
type EditorField = Exclude<keyof AppearanceChoices, 'skin'>;
type PhysicalPool = ReturnType<typeof lifespanPhysicalTraits>;
const physicalFields = ['eyes', 'eyebrows', 'nose', 'mouth', 'freckles', 'eyeColor', 'hairColor'] as const;
type PhysicalField = (typeof physicalFields)[number];
const unavailable = 'This choice has no compatible portrait artwork for the current appearance.';

export function createAppearanceCatalog(sourceFor: (file: string) => string | undefined) {
  const globalChoices = new Map<AvatarComponent, Set<string>>();
  const physicalPools = new Map<Context['gender'], PhysicalPool>();
  const resolve = (context: Context, appearance: Appearance) =>
    resolvePlayableAvatar(appearance, context.age, context.gender, sourceFor, avatarManifest, webAvatarTemplateSupport);

  function supportedAnywhere(component: AvatarComponent, value: string) {
    let choices = globalChoices.get(component);
    if (!choices) {
      choices = new Set(lifespanAvatarTemplates.flatMap(({ id }) => avatarCatalogChoices(id, component, sourceFor)
        .filter(({ issues }) => !issues.length).map(({ requested }) => requested)));
      globalChoices.set(component, choices);
    }
    return choices.has(value);
  }

  function physicalPool(gender: Context['gender']) {
    let choices = physicalPools.get(gender);
    if (!choices) {
      const templates = lifespanAvatarTemplates.filter((entry) => gender === 'nonbinary' || entry.gender === gender);
      choices = lifespanPhysicalTraits(templates.map(({ id }) => id), sourceFor);
      physicalPools.set(gender, choices);
    }
    return choices;
  }

  function changeIssue(context: Context, current: Appearance, next: Appearance, complete = false): string | undefined {
    if (context.gender === 'nonbinary') {
      const before = avatarComponentChoices(current);
      return Object.entries(avatarComponentChoices(next)).some(([key, value]) => {
        const component = key as AvatarComponent;
        return value !== undefined && (complete || value !== before[component]) && !supportedAnywhere(component, value);
      }) ? unavailable : undefined;
    }
    const result = resolve(context, next);
    if (result.mode === 'png') return;
    if (!complete) {
      const before = resolve(context, current);
      const previousChoices = avatarComponentChoices(current);
      const invalidChangedComponent = result.preview?.compatibility?.some(({ component, requested, status }) =>
        requested !== previousChoices[component] && (status === 'unresolved' || status === 'invalid-asset' || status === 'conditional'));
      // Allow a legacy character to resolve an incompatible choice one change at a time.
      if (!invalidChangedComponent && before.mode === 'procedural' && result.issues.every((issue) => before.issues.includes(issue))) return;
    }
    return result.issues[0] ?? unavailable;
  }

  function birthIssue(gender: Context['gender'], next: Appearance, before?: Appearance) {
    const pool = physicalPool(gender);
    const invalid = physicalFields.some((field) => {
      const value = next[field] ?? (field === 'eyebrows' ? 'Classic' : undefined);
      return value !== undefined && (!before || before[field] !== next[field]) && !birthChoice(pool, field, value);
    });
    const invalidSkin = (!before || before.skin !== next.skin) && !pool.skin.some((tone) => tone === next.skin);
    return invalid || invalidSkin ? 'Choose physical traits supported at every age.' : undefined;
  }

  function editorIssue(context: Context, current: Appearance, next: Appearance) {
    return (context.age === 0 ? birthIssue(context.gender, next, current) : undefined) ?? changeIssue(context, current, next);
  }

  function birthChoice(pool: PhysicalPool, field: PhysicalField, value: string) {
    return value === 'None' || (pool[field] as readonly string[]).includes(value);
  }

  function canonicalChoice(context: Context, current: Appearance, component: 'hair' | 'outfit', value: string) {
    const template = avatarTemplateFor(portraitAge(context.age), context.gender);
    if (!template) return supportedAnywhere(component, value);
    const appearance = component === 'hair' ? { ...current, hair: value as Appearance['hair'] } :
      { ...current, outfit: Number(value), wear: { ...current.wear, outfit: undefined } };
    const result = resolve(context, appearance);
    const choice = (result.mode === 'png' ? result.scene : result.preview)?.compatibility?.find((entry) => entry.component === component);
    // Keep the canonical artwork once, while accepting a legacy alias from an existing save.
    return choice?.requested === value && choice.status === 'exact';
  }

  function editorChoice(context: Context, current: Appearance, field: EditorField, value: string) {
    const next = { ...current, [field]: value };
    if (context.age === 0 && field !== 'hair' && !birthChoice(physicalPool(context.gender), field, value)) return false;
    return (field !== 'hair' || canonicalChoice(context, current, field, value)) && !editorIssue(context, current, next);
  }

  function accessoryChangeIssue(life: Life, choices: NonNullable<Appearance['accessories']>) {
    const current = life.character.appearance;
    const next = applyAccessories(current, choices);
    if (choices.glasses === 'Prescription Frames' && hasVisionPrescription(life)) {
      // Treatment remains available even when the anatomy needs a procedural prescription portrait.
      return changeIssue(life.character, current, { ...next, accessories: { ...choices, glasses: current.accessories?.glasses ?? 'None' } });
    }
    return changeIssue(life.character, current, next);
  }

  function styleIssue(life: Life, action: StyleAction) {
    const { character } = life;
    if (action.change === 'salon' && !['haircut', 'color', 'beard', 'makeup'].includes(action.service)) return;
    if (action.change === 'routine') return;
    if (action.change === 'salon' && action.service === 'haircut' && action.option &&
        !canonicalChoice(character, character.appearance, 'hair', action.option)) return unavailable;
    return changeIssue(character, character.appearance, stylePreview(life, action),
      action.change === 'buy' || (action.change === 'wear' && action.item !== undefined));
  }

  function surgeryIssue(life: Life, procedureId: string, target?: CosmeticTarget) {
    const procedure = findProcedure(procedureId);
    if (!procedure?.feature) return;
    const { character } = life;
    return changeIssue(character, character.appearance, cosmeticPreview(character.appearance, procedure, target));
  }

  function actionIssue(life: Life, action: Action) {
    const { character } = life;
    switch (action.type) {
      case 'change-hair':
      case 'change-appearance':
        return editorIssue(character, character.appearance, mergeAppearance(character.appearance, action.choices, character.age));
      case 'change-accessories': return accessoryChangeIssue(life, action.choices);
      case 'personal-style': return styleIssue(life, action);
      case 'consult-cosmetic': return surgeryIssue(life, action.procedure, action.target);
      case 'plastic-surgery': {
        const consultation = life.personalCare?.assessed;
        if (consultation?.procedure === action.procedure) return surgeryIssue(life, action.procedure, consultation.target);
        break;
      }
    }
  }

  function profileIssue(profile: ProfileInput) {
    if (!profile.appearance || !validFace(profile.appearance)) return;
    const next = mergeAppearance(creationAppearance, profile.appearance);
    return birthIssue(profile.gender, next) ?? changeIssue({ age: 0, gender: profile.gender }, creationAppearance, next, true);
  }

  return { supportedAnywhere, editorIssue, editorChoice, canonicalChoice, accessoryChangeIssue, styleIssue, surgeryIssue, actionIssue, profileIssue };
}
