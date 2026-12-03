import type { AvatarComponent, AvatarSelection, AvatarTemplateId } from './avatarManifest.ts';

type VisualRule = { substitute: string; reason: string } | { represent: string; reason: string } | { omit: true; reason: string };
export type VisualRules = Partial<Record<AvatarTemplateId,
  Partial<Record<AvatarComponent, Readonly<Record<string, VisualRule>>>>>>;

export const baselineAvatarVisualRules: VisualRules = {
  'child-male': {
    hair: {
      Crop: { substitute: 'French Crop', reason: 'The fitted Child crop keeps the short sides and compact forward fringe.' },
      Sweep: { substitute: 'Side Part', reason: 'The fitted Child side part keeps the diagonal forelock and exposed forehead.' },
    },
  },
  'teen-male': {
    hair: {
      Crop: { substitute: 'French Crop', reason: 'Short sides and a compact forward fringe preserve the crop silhouette.' },
      Sweep: { substitute: 'Side Part', reason: 'The right-side part and long swept forelock follow the procedural Sweep.' },
      'Middle Part': { substitute: 'Curtains', reason: 'Two center-parted forelocks keep the same open forehead.' },
    },
  },
  'teen-female': {
    hair: {
      'Wavy Hair': { substitute: 'Short Wolf Cut', reason: 'Medium-length waves, temple framing, and nape volume retain a similar outline.' },
    },
  },
};

const olderMaleHair = baselineAvatarVisualRules['teen-male']!.hair;
const femaleHairAfterInfancy = {
  Tousled: { represent: 'Short Wolf Cut', reason: 'Short Wolf Cut carries the loose, layered silhouette into later stages.' },
  Crop: { represent: 'Bob', reason: 'Bob carries the forward fringe into a jaw-length cut.' },
  Sweep: { represent: 'Butterfly Bob', reason: 'Butterfly Bob carries the swept strands into a longer, face-framing cut.' },
};
const olderFemaleHair = { ...baselineAvatarVisualRules['teen-female']!.hair, ...femaleHairAfterInfancy };
const infantHair = {
  'French Crop': { represent: 'Crop', reason: 'Infant Crop keeps the short forward fringe without the older cut’s defined sides.' },
  'Side Part': { represent: 'Sweep', reason: 'Infant Sweep keeps the diagonal forelock in softer scalp-fitting proportions.' },
};
const infantOutfits = Object.fromEntries(['1', '2', '3', '4'].map((index) => [index, {
  represent: '0', reason: 'Charcoal Crewneck is the fitted Infant basic garment. The requested index remains available at later stages.',
}]));

export const avatarVisualRules: VisualRules = {
  ...baselineAvatarVisualRules,
  'child-female': { hair: femaleHairAfterInfancy },
  'teen-female': { hair: olderFemaleHair },
  'adult-male': { hair: olderMaleHair }, 'adult-female': { hair: olderFemaleHair },
  'mature-male': { hair: olderMaleHair }, 'mature-female': { hair: olderFemaleHair },
  'elder-male': { hair: olderMaleHair }, 'elder-female': { hair: olderFemaleHair },
  'infant-male': { hair: infantHair, outfit: infantOutfits },
  'infant-female': { hair: infantHair, outfit: infantOutfits },
};

export type AvatarCompatibilityDecision = {
  component: AvatarComponent;
  requested: string;
  resolved?: string;
  assetIds: readonly string[];
  status: 'exact' | 'substituted' | 'represented' | 'conditional' | 'unresolved' | 'invalid-asset';
  reason?: string;
};

export function avatarVisualRule(template: AvatarTemplateId, component: AvatarComponent, requested: string, policy = avatarVisualRules) {
  const rules = policy[template]?.[component];
  return rules && Object.hasOwn(rules, requested) ? rules[requested] : undefined;
}

export function resolveVisualMapping(
  template: AvatarTemplateId, component: AvatarComponent, requested: string,
  mappings?: Readonly<Record<string, AvatarSelection>>,
  rule: VisualRule | null | undefined = avatarVisualRule(template, component, requested),
): { decision: AvatarCompatibilityDecision; group?: AvatarSelection } {
  const base = { component, requested, assetIds: [] };
  if (mappings && Object.hasOwn(mappings, requested)) {
    const group = mappings[requested];
    return { group, decision: { ...base, resolved: requested, assetIds: Object.values(group ?? {}),
      status: group ? 'exact' : 'invalid-asset', reason: group ? undefined : 'The exact catalog entry is invalid.' } };
  }
  const infant = template.startsWith('infant-');
  const alias = rule && 'substitute' in rule && component === 'hair';
  const representation = rule && 'represent' in rule &&
    (component === 'hair' || (infant && component === 'outfit' && /^[1-4]$/.test(requested) && rule.represent === '0'));
  const target = alias ? rule.substitute : representation ? rule.represent : undefined;
  // Resolve directly to an exact catalog group. A rule chain or cycle has no artwork target.
  if (target && target !== requested && rule?.reason.trim() && mappings && Object.hasOwn(mappings, target)) {
    const group = mappings[target];
    const valid = component === 'hair' ? target !== 'Bald' && group?.frontHair : group?.outfit && group.collar;
    if (group && valid) return { group, decision: { ...base, resolved: target, assetIds: Object.values(group),
      status: alias ? 'substituted' : 'represented', reason: rule.reason } };
  }
  return { decision: { ...base, status: 'unresolved',
    reason: rule ? 'The approved rule has no compatible fitted target.' : 'No PNG mapping or approved visual substitute.' } };
}
