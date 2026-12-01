import type { AvatarComponent, AvatarSelection, AvatarTemplateId } from './avatarManifest.ts';

type VisualRule = { substitute: string; reason: string } | { omit: true; reason: string };
type VisualRules = Partial<Record<AvatarTemplateId,
  Partial<Record<AvatarComponent, Readonly<Record<string, VisualRule>>>>>>;

export const avatarVisualRules: VisualRules = {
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

export type AvatarCompatibilityDecision = {
  component: AvatarComponent;
  requested: string;
  resolved?: string;
  assetIds: readonly string[];
  status: 'exact' | 'substituted' | 'omitted' | 'unresolved' | 'invalid-asset';
  reason?: string;
};

export function avatarVisualRule(template: AvatarTemplateId, component: AvatarComponent, requested: string) {
  const rules = avatarVisualRules[template]?.[component];
  return rules && Object.hasOwn(rules, requested) ? rules[requested] : undefined;
}

export function resolveVisualMapping(
  template: AvatarTemplateId, component: AvatarComponent, requested: string,
  mappings?: Readonly<Record<string, AvatarSelection>>,
  rule: VisualRule | undefined = avatarVisualRule(template, component, requested),
): { decision: AvatarCompatibilityDecision; group?: AvatarSelection } {
  const base = { component, requested, assetIds: [] };
  if (mappings && Object.hasOwn(mappings, requested)) {
    const group = mappings[requested];
    return { group, decision: { ...base, resolved: requested, assetIds: Object.values(group ?? {}),
      status: group ? 'exact' : 'invalid-asset', reason: group ? undefined : 'The exact catalog entry is invalid.' } };
  }
  if (rule && 'substitute' in rule && component === 'hair' && rule.substitute !== 'Bald' &&
      rule.reason.trim() && mappings && Object.hasOwn(mappings, rule.substitute) && mappings[rule.substitute]?.frontHair) {
    const group = mappings[rule.substitute]!;
    return { group, decision: { ...base, resolved: rule.substitute, assetIds: Object.values(group), status: 'substituted', reason: rule.reason } };
  }
  // Equipping wardrobe, accessories, makeup, or a permanent feature always requires its own representation.
  if (rule && 'omit' in rule && component === 'freckles' && rule.reason.trim()) {
    return { decision: { ...base, status: 'omitted', reason: rule.reason } };
  }
  return { decision: { ...base, status: 'unresolved',
    reason: rule ? 'The approved rule has no compatible fitted target.' : 'No PNG mapping or approved visual substitute.' } };
}
