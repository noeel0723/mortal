import type { AvatarComponent, AvatarSelection, AvatarTemplateId } from './avatarManifest.ts';

type VisualRule = { substitute: string; reason: string } | { represent: string; reason: string } | { omit: true; reason: string };
export type VisualRules = Partial<Record<AvatarTemplateId,
  Partial<Record<AvatarComponent, Readonly<Record<string, VisualRule>>>>>>;

export const baselineAvatarVisualRules: VisualRules = {
  'child-male': {
    hair: {
      Crop: { substitute: 'French Crop', reason: 'The fitted Child crop keeps the short sides and compact forward fringe.' },
      Sweep: { substitute: 'Messy Fringe', reason: 'Child stage represents swept hair with Messy Fringe.' },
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
      'Wavy Hair': { substitute: 'Long Side-Swept Waves', reason: 'Wavy layers retain the flowing silhouette.' },
    },
  },
};

const teenAdultMaleHair = {
  ...baselineAvatarVisualRules['teen-male']!.hair,
  'Baby Messy Fringe': { represent: 'Tousled', reason: 'Carries the messy forward fringe into teen and adult stages.' },
  'Baby Spiky': { represent: 'Taper Fade', reason: 'Carries the short textured spiky top into teen and adult stages.' },
  'Baby Textured Crop': { represent: 'French Crop', reason: 'Carries the short textured crop into teen and adult stages.' },
  'Messy Fringe': { represent: 'Tousled', reason: 'Carries the child messy fringe into teen and adult stages.' },
  Spiky: { represent: 'Taper Fade', reason: 'Carries the short spiky child cut into teen and adult stages.' },
  'Textured Crop': { represent: 'French Crop', reason: 'Carries the child textured crop into teen and adult stages.' },
  'Diffuse Thinning': { represent: 'French Crop', reason: 'Younger stages use a full short crop before hair thinning.' },
  'Horseshoe Balding': { represent: 'Buzz Cut', reason: 'Younger stages use a close buzz cut before balding.' },
  'Receding Textured Crop': { represent: 'French Crop', reason: 'Younger stages use a full textured crop before recession.' },
  'Mature Swept Back': { represent: 'Side Part', reason: 'Younger stages use a swept side part.' },
  'Mature Short Crop': { represent: 'French Crop', reason: 'Younger stages use a classic short crop.' },
};

const matureElderMaleHair = {
  Crop: { represent: 'Mature Short Crop', reason: 'Carries the short crop into mature and elder stages.' },
  Sweep: { represent: 'Mature Swept Back', reason: 'Carries the swept hair silhouette into mature and elder stages.' },
  'Middle Part': { represent: 'Mature Swept Back', reason: 'Carries the parted top into mature and elder stages.' },
  Tousled: { represent: 'Mature Swept Back', reason: 'Carries tousled volume into a mature swept-back style.' },
  'Side Part': { represent: 'Mature Swept Back', reason: 'Carries the side part into a mature swept-back cut.' },
  'Buzz Cut': { represent: 'Diffuse Thinning', reason: 'Carries a very short cut into mature diffuse thinning.' },
  'French Crop': { represent: 'Mature Short Crop', reason: 'Carries the short forward crop into mature short crop.' },
  'Two Block': { represent: 'Mature Swept Back', reason: 'Carries layered volume into mature swept-back hair.' },
  'Taper Fade': { represent: 'Mature Short Crop', reason: 'Carries tapered sides into mature short crop.' },
  Curtains: { represent: 'Mature Swept Back', reason: 'Carries parted hair into mature swept-back hair.' },
  'Low Fade': { represent: 'Receding Textured Crop', reason: 'Carries short faded sides into receding textured crop.' },
  Mullet: { represent: 'Mature Swept Back', reason: 'Carries longer swept styling into mature swept-back hair.' },
  'Medium Shaggy Wolf Cut': { represent: 'Mature Swept Back', reason: 'Carries shaggy volume into mature swept-back hair.' },
  'Messy Wavy Curtains': { represent: 'Mature Swept Back', reason: 'Carries wavy parted hair into mature swept-back hair.' },
  'Voluminous Curly Fringe': { represent: 'Receding Textured Crop', reason: 'Carries textured fringe into receding textured crop.' },
  'Baby Messy Fringe': { represent: 'Mature Short Crop', reason: 'Carries fringe styling into mature short crop.' },
  'Baby Spiky': { represent: 'Diffuse Thinning', reason: 'Carries short spiky styling into mature diffuse thinning.' },
  'Baby Textured Crop': { represent: 'Mature Short Crop', reason: 'Carries short crop styling into mature short crop.' },
  'Messy Fringe': { represent: 'Mature Short Crop', reason: 'Carries fringe styling into mature short crop.' },
  Spiky: { represent: 'Diffuse Thinning', reason: 'Carries short spiky styling into mature diffuse thinning.' },
  'Textured Crop': { represent: 'Receding Textured Crop', reason: 'Carries textured crop styling into receding textured crop.' },
};

const childMaleHair = {
  ...baselineAvatarVisualRules['child-male']!.hair,
  Tousled: { represent: 'Messy Fringe', reason: 'Child stage represents Tousled with Messy Fringe.' },
  'Side Part': { represent: 'Messy Fringe', reason: 'Child stage represents Side Part with Messy Fringe.' },
  'Middle Part': { represent: 'Messy Fringe', reason: 'Child stage represents Middle Part with Messy Fringe.' },
  'Two Block': { represent: 'Messy Fringe', reason: 'Child stage represents Two Block with Messy Fringe.' },
  'Taper Fade': { represent: 'Low Fade', reason: 'Child stage represents Taper Fade with Low Fade.' },
  Curtains: { represent: 'Messy Fringe', reason: 'Child stage represents Curtains with Messy Fringe.' },
  Mullet: { represent: 'Spiky', reason: 'Child stage represents Mullet with Spiky.' },
  'Baby Messy Fringe': { represent: 'Messy Fringe', reason: 'Grows out into the child messy fringe cut.' },
  'Baby Spiky': { represent: 'Spiky', reason: 'Grows out into the child spiky cut.' },
  'Baby Textured Crop': { represent: 'Textured Crop', reason: 'Grows out into the child textured crop.' },
  'Medium Shaggy Wolf Cut': { represent: 'Messy Fringe', reason: 'Child stage represents shaggy layers with Messy Fringe.' },
  'Messy Wavy Curtains': { represent: 'Messy Fringe', reason: 'Child stage represents wavy curtains with Messy Fringe.' },
  'Voluminous Curly Fringe': { represent: 'Messy Fringe', reason: 'Child stage represents curly fringe with Messy Fringe.' },
  'Diffuse Thinning': { represent: 'Textured Crop', reason: 'Child stage uses a full textured crop.' },
  'Horseshoe Balding': { represent: 'Buzz Cut', reason: 'Child stage uses a short buzz cut.' },
  'Receding Textured Crop': { represent: 'Textured Crop', reason: 'Child stage uses a full textured crop.' },
  'Mature Swept Back': { represent: 'Messy Fringe', reason: 'Child stage uses Messy Fringe.' },
  'Mature Short Crop': { represent: 'Textured Crop', reason: 'Child stage uses a short textured crop.' },
};

const childFemaleHair = {
  Tousled: { represent: 'Short Wolf Cut', reason: 'Short Wolf Cut carries the loose, layered silhouette into childhood.' },
  Crop: { represent: 'Side-Swept Pixie', reason: 'Side-Swept Pixie carries the short cut into childhood.' },
  Sweep: { represent: 'Side-Swept Pixie', reason: 'Side-Swept Pixie carries the swept strands into childhood.' },
  'Wavy Hair': { represent: 'Short Wolf Cut', reason: 'Child stage represents wavy hair with Short Wolf Cut.' },
  Bob: { represent: 'Classic Bob', reason: 'Child stage represents Bob with Classic Bob.' },
  Ponytail: { represent: 'Double Buns', reason: 'Child stage represents tied hair with Double Buns.' },
  Bun: { represent: 'Double Buns', reason: 'Child stage represents Bun with Double Buns.' },
  'Braided Shaggy Bob': { represent: 'Classic Bob', reason: 'Child stage represents Braided Shaggy Bob with Classic Bob.' },
  'Butterfly Bob': { represent: 'Short Wolf Cut', reason: 'Child stage represents Butterfly Bob with Short Wolf Cut.' },
  'Two-Tone Long Layers': { represent: 'Short Wolf Cut', reason: 'Child stage represents long layers with Short Wolf Cut.' },
  'Baby Classic Bob': { represent: 'Classic Bob', reason: 'Grows out into the child classic bob.' },
  'Baby Double Buns': { represent: 'Double Buns', reason: 'Grows out into child double buns.' },
  'Baby Side-Swept Pixie': { represent: 'Side-Swept Pixie', reason: 'Grows out into the child side-swept pixie.' },
  'Long Feathered Wolf Cut': { represent: 'Short Wolf Cut', reason: 'Child stage represents long wolf cut with Short Wolf Cut.' },
  'Long Side-Swept Waves': { represent: 'Short Wolf Cut', reason: 'Child stage represents long waves with Short Wolf Cut.' },
  'Medium Hush Cut': { represent: 'Short Wolf Cut', reason: 'Child stage represents medium layers with Short Wolf Cut.' },
  'Short Ponytail Bangs': { represent: 'Double Buns', reason: 'Child stage represents ponytail bangs with Double Buns.' },
  'Tousled Shaggy Bob': { represent: 'Classic Bob', reason: 'Child stage represents shaggy bob with Classic Bob.' },
  'Feathered Scene Layers': { represent: 'Short Wolf Cut', reason: 'Child stage represents feathered scene layers with Short Wolf Cut.' },
  'Two-Tone Wolf Bob': { represent: 'Short Wolf Cut', reason: 'Child stage represents two-tone wolf bob with Short Wolf Cut.' },
  'Two-Tone Half-Up Ponytail': { represent: 'Double Buns', reason: 'Child stage represents half-up ponytail with Double Buns.' },
  'Layered Shoulder Waves': { represent: 'Short Wolf Cut', reason: 'Child stage represents shoulder waves with Short Wolf Cut.' },
  'Soft Wavy Lob': { represent: 'Classic Bob', reason: 'Child stage represents wavy lob with Classic Bob.' },
  'Wispy Rounded Bob': { represent: 'Classic Bob', reason: 'Child stage represents wispy bob with Classic Bob.' },
  'Classic Swept Bouffant': { represent: 'Side-Swept Pixie', reason: 'Child stage represents short swept hair with Side-Swept Pixie.' },
  'Sleek Side Bob': { represent: 'Classic Bob', reason: 'Child stage represents sleek side bob with Classic Bob.' },
};

const teenAdultFemaleHair = {
  ...baselineAvatarVisualRules['teen-female']!.hair,
  Tousled: { represent: 'Tousled Shaggy Bob', reason: 'Tousled Shaggy Bob carries the loose, layered silhouette into teen and adult stages.' },
  Crop: { represent: 'Fluffy Layered Bob', reason: 'Fluffy Layered Bob carries the short soft cut into teen and adult stages.' },
  Sweep: { represent: 'Long Side-Swept Waves', reason: 'Long Side-Swept Waves carries the swept silhouette into teen and adult stages.' },
  Ponytail: { represent: 'Short Ponytail Bangs', reason: 'Short Ponytail Bangs carries the ponytail cut in teen and adult stages.' },
  'Short Wolf Cut': { represent: 'Long Feathered Wolf Cut', reason: 'Long Feathered Wolf Cut grows out the short wolf cut.' },
  Bun: { represent: 'Short Ponytail Bangs', reason: 'Short Ponytail Bangs represents tied hair in teen and adult stages.' },
  'Butterfly Bob': { represent: 'Medium Hush Cut', reason: 'Medium Hush Cut carries the layered bob silhouette.' },
  'Baby Classic Bob': { represent: 'Bob', reason: 'Carries the classic bob silhouette into teen and adult stages.' },
  'Baby Double Buns': { represent: 'Short Ponytail Bangs', reason: 'Carries tied styling into teen and adult stages.' },
  'Baby Side-Swept Pixie': { represent: 'Fluffy Layered Bob', reason: 'Carries the short side-swept silhouette into teen and adult stages.' },
  'Classic Bob': { represent: 'Bob', reason: 'Carries the child classic bob into teen and adult stages.' },
  'Double Buns': { represent: 'Short Ponytail Bangs', reason: 'Carries child tied styling into teen and adult stages.' },
  'Side-Swept Pixie': { represent: 'Fluffy Layered Bob', reason: 'Carries the child side-swept cut into teen and adult stages.' },
  'Layered Shoulder Waves': { represent: 'Long Side-Swept Waves', reason: 'Younger stages represent layered shoulder waves with Long Side-Swept Waves.' },
  'Soft Wavy Lob': { represent: 'Medium Hush Cut', reason: 'Younger stages represent wavy lob with Medium Hush Cut.' },
  'Wispy Rounded Bob': { represent: 'Tousled Shaggy Bob', reason: 'Younger stages represent wispy bob with Tousled Shaggy Bob.' },
  'Classic Swept Bouffant': { represent: 'Fluffy Layered Bob', reason: 'Younger stages represent short swept hair with Fluffy Layered Bob.' },
  'Sleek Side Bob': { represent: 'Bob', reason: 'Younger stages represent sleek side bob with Bob.' },
};

const matureElderFemaleHair = {
  Tousled: { represent: 'Soft Wavy Lob', reason: 'Carries tousled movement into a soft wavy lob.' },
  Crop: { represent: 'Classic Swept Bouffant', reason: 'Carries short hair into a classic swept bouffant.' },
  Sweep: { represent: 'Sleek Side Bob', reason: 'Carries side-swept hair into a sleek side bob.' },
  'Wavy Hair': { represent: 'Soft Wavy Lob', reason: 'Carries wavy hair into a soft wavy lob.' },
  Bob: { represent: 'Wispy Rounded Bob', reason: 'Carries the bob silhouette into a mature wispy rounded bob.' },
  Ponytail: { represent: 'Classic Swept Bouffant', reason: 'Carries neat short/up styling into a classic swept bouffant.' },
  'Short Wolf Cut': { represent: 'Soft Wavy Lob', reason: 'Carries layered movement into a soft wavy lob.' },
  Bun: { represent: 'Classic Swept Bouffant', reason: 'Carries classic neat styling into a classic swept bouffant.' },
  'Braided Shaggy Bob': { represent: 'Soft Wavy Lob', reason: 'Carries textured bob volume into a soft wavy lob.' },
  'Butterfly Bob': { represent: 'Soft Wavy Lob', reason: 'Carries face-framing layers into a soft wavy lob.' },
  'Two-Tone Long Layers': { represent: 'Layered Shoulder Waves', reason: 'Carries long layers into layered shoulder waves.' },
  'Long Feathered Wolf Cut': { represent: 'Layered Shoulder Waves', reason: 'Carries long feathered layers into layered shoulder waves.' },
  'Long Side-Swept Waves': { represent: 'Layered Shoulder Waves', reason: 'Carries side-swept waves into layered shoulder waves.' },
  'Medium Hush Cut': { represent: 'Soft Wavy Lob', reason: 'Carries medium face-framing layers into a soft wavy lob.' },
  'Short Ponytail Bangs': { represent: 'Wispy Rounded Bob', reason: 'Carries bangs and chin-length volume into a wispy rounded bob.' },
  'Tousled Shaggy Bob': { represent: 'Wispy Rounded Bob', reason: 'Carries shaggy bob framing into a wispy rounded bob.' },
  'Fluffy Layered Bob': { represent: 'Wispy Rounded Bob', reason: 'Carries fluffy bob framing into a mature wispy rounded bob.' },
  'Messy Hairpin Bob': { represent: 'Soft Wavy Lob', reason: 'Carries tousled bob volume into a mature soft wavy lob.' },
  'Feathered Scene Layers': { represent: 'Layered Shoulder Waves', reason: 'Carries long feathered layers into mature layered shoulder waves.' },
  'Two-Tone Wolf Bob': { represent: 'Soft Wavy Lob', reason: 'Carries shaggy layered bob volume into a mature soft wavy lob.' },
  'Two-Tone Half-Up Ponytail': { represent: 'Layered Shoulder Waves', reason: 'Carries long layered volume into mature layered shoulder waves.' },
  'Baby Classic Bob': { represent: 'Wispy Rounded Bob', reason: 'Carries bob framing into a mature wispy rounded bob.' },
  'Baby Double Buns': { represent: 'Classic Swept Bouffant', reason: 'Carries neat styling into a classic swept bouffant.' },
  'Baby Side-Swept Pixie': { represent: 'Classic Swept Bouffant', reason: 'Carries short swept hair into a classic swept bouffant.' },
  'Classic Bob': { represent: 'Sleek Side Bob', reason: 'Carries the classic bob into a mature sleek side bob.' },
  'Double Buns': { represent: 'Classic Swept Bouffant', reason: 'Carries neat styling into a classic swept bouffant.' },
  'Side-Swept Pixie': { represent: 'Classic Swept Bouffant', reason: 'Carries short swept hair into a classic swept bouffant.' },
};

const infantMaleHair = {
  Tousled: { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  Crop: { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
  Sweep: { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'Buzz Cut': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
  'Side Part': { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'Middle Part': { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'French Crop': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop for short crop cuts.' },
  'Two Block': { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'Taper Fade': { represent: 'Baby Spiky', reason: 'Infant stage uses Baby Spiky.' },
  Curtains: { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'Low Fade': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
  Mullet: { represent: 'Baby Spiky', reason: 'Infant stage uses Baby Spiky.' },
  'Messy Fringe': { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  Spiky: { represent: 'Baby Spiky', reason: 'Infant stage uses Baby Spiky.' },
  'Textured Crop': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
  'Medium Shaggy Wolf Cut': { represent: 'Baby Messy Fringe', reason: 'Infant stage represents longer fringe with Baby Messy Fringe.' },
  'Messy Wavy Curtains': { represent: 'Baby Messy Fringe', reason: 'Infant stage represents parted hair with Baby Messy Fringe.' },
  'Voluminous Curly Fringe': { represent: 'Baby Messy Fringe', reason: 'Infant stage represents curly fringe with Baby Messy Fringe.' },
  'Diffuse Thinning': { represent: 'Baby Textured Crop', reason: 'Infant stage uses soft baby hair.' },
  'Horseshoe Balding': { represent: 'Baby Textured Crop', reason: 'Infant stage uses soft baby hair.' },
  'Receding Textured Crop': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
  'Mature Swept Back': { represent: 'Baby Messy Fringe', reason: 'Infant stage uses Baby Messy Fringe.' },
  'Mature Short Crop': { represent: 'Baby Textured Crop', reason: 'Infant stage uses Baby Textured Crop.' },
};

const infantFemaleHair = {
  Tousled: { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  Crop: { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  Sweep: { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  'Wavy Hair': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'French Crop': { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  'Side Part': { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  Bob: { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  Ponytail: { represent: 'Baby Double Buns', reason: 'Infant stage uses Baby Double Buns.' },
  'Short Wolf Cut': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  Bun: { represent: 'Baby Double Buns', reason: 'Infant stage uses Baby Double Buns.' },
  'Braided Shaggy Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Butterfly Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Two-Tone Long Layers': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Classic Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Double Buns': { represent: 'Baby Double Buns', reason: 'Infant stage uses Baby Double Buns.' },
  'Side-Swept Pixie': { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  'Long Feathered Wolf Cut': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Long Side-Swept Waves': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Medium Hush Cut': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Short Ponytail Bangs': { represent: 'Baby Double Buns', reason: 'Infant stage uses Baby Double Buns.' },
  'Tousled Shaggy Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Fluffy Layered Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Messy Hairpin Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Feathered Scene Layers': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Two-Tone Wolf Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Two-Tone Half-Up Ponytail': { represent: 'Baby Double Buns', reason: 'Infant stage uses Baby Double Buns.' },
  'Layered Shoulder Waves': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Soft Wavy Lob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Wispy Rounded Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
  'Classic Swept Bouffant': { represent: 'Baby Side-Swept Pixie', reason: 'Infant stage uses Baby Side-Swept Pixie.' },
  'Sleek Side Bob': { represent: 'Baby Classic Bob', reason: 'Infant stage uses Baby Classic Bob.' },
};

const basicOverflowRules = (count: number) => Object.fromEntries(
  Array.from({ length: Math.max(0, 8 - count) }, (_, i) => {
    const idx = count + i;
    const fallback = String(idx % count);
    return [String(idx), {
      represent: fallback,
      reason: `Mapped out-of-range basic outfit index ${idx} to fitted stage outfit ${fallback}.`,
    }];
  }),
);

const infantOutfits = basicOverflowRules(3);
const youthOutfits = basicOverflowRules(4);
const adultFemaleOutfits = basicOverflowRules(7);
const matureMaleOutfits = basicOverflowRules(6);
const matureFemaleOutfits = basicOverflowRules(5);

export const avatarVisualRules: VisualRules = {
  ...baselineAvatarVisualRules,
  'child-male': { hair: childMaleHair, outfit: youthOutfits },
  'child-female': { hair: childFemaleHair, outfit: youthOutfits },
  'teen-male': { hair: teenAdultMaleHair, outfit: youthOutfits },
  'teen-female': { hair: teenAdultFemaleHair, outfit: youthOutfits },
  'adult-male': { hair: teenAdultMaleHair }, 'adult-female': { hair: teenAdultFemaleHair, outfit: adultFemaleOutfits },
  'mature-male': { hair: matureElderMaleHair, outfit: matureMaleOutfits }, 'mature-female': { hair: matureElderFemaleHair, outfit: matureFemaleOutfits },
  'elder-male': { hair: matureElderMaleHair, outfit: matureMaleOutfits }, 'elder-female': { hair: matureElderFemaleHair, outfit: matureFemaleOutfits },
  'infant-male': { hair: infantMaleHair, outfit: infantOutfits },
  'infant-female': { hair: infantFemaleHair, outfit: infantOutfits },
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
  const alias = rule && 'substitute' in rule && component === 'hair';
  const representation = rule && 'represent' in rule &&
    (component === 'hair' || (component === 'outfit' && /^[0-7]$/.test(requested)));
  const target = alias ? rule.substitute : representation ? rule.represent : undefined;
  // Resolve directly to an exact catalog group. A rule chain or cycle has no artwork target.
  if (target && target !== requested && rule?.reason.trim() && mappings && Object.hasOwn(mappings, target)) {
    const group = mappings[target];
    const valid = component === 'hair' ? target !== 'Bald' && group?.frontHair : Boolean(group?.outfit);
    if (group && valid) return { group, decision: { ...base, resolved: target, assetIds: Object.values(group),
      status: alias ? 'substituted' : 'represented', reason: rule.reason } };
  }
  return { decision: { ...base, status: 'unresolved',
    reason: rule ? 'The approved rule has no compatible fitted target.' : 'No PNG mapping or approved visual substitute.' } };
}
