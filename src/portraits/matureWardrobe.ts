import type { AvatarComponent } from './avatarManifest.ts';

const commonHats = [
  'Black Cap', 'White Cap', 'New Era Cap', 'Fedora', 'ducati-cap', 'ferrari-racing-cap',
  'monsters-university-cap', 'mugiwara-straw-hat', 'nba-snapback', 'spidey-cap',
];
const commonEyewear = [
  'Cat-Eye Frames', 'Square Frames', 'Tony Stark Glasses', 'Round Frames', 'Aviators', 'Prescription Frames', 'tide-frames', 'dusk-frames',
];
const common = { piercing: ['stud', 'ring', 'gem'], tattoo: ['sprig', 'comet', 'waves'], makeup: ['On'], freckles: ['Freckles'] };

// Each list records the Adult choices reviewed on the corresponding shared Mature geometry.
export const matureWardrobeChoices: Record<'male' | 'female', Partial<Record<AvatarComponent, readonly string[]>>> = {
  male: {
    ...common,
    outfit: ['0', '1', '2', '3', '4', 'casual-tee', 'ferrari-jacket', 'itadori-hoodie', 'jester-hoodie', 'korean-tshirt',
      'leather-jacket', 'manchester-united', 'spidey-hoodie', 'spidey-shirt', 'white-hoodie', 'white-sweatshirt'],
    hat: commonHats,
    glasses: commonEyewear,
    ear: ['seed-earclips', 'kite-earclips'],
    neck: ['moon-chain', 'woven-chain'],
    beard: ['Light Stubble', 'Heavy Stubble', 'Mustache', 'Goatee', 'Short Beard', 'Full Beard'],
  },
  female: {
    ...common,
    outfit: ['0', '1', '2', '3', '4', 'female-bape-hoodie', 'female-blue-dress', 'female-formal-shirt', 'female-black-halter',
      'female-fur-hoodie', 'female-newjeans-jersey', 'female-off-shoulder', 'female-sailor-tee', 'female-sports-bra'],
    hat: [...commonHats, 'french-beret', 'ribbon-headband', 'ribbon-bow'],
    glasses: [...commonEyewear, 'oval-gold-frames', 'rose-clear-frames'],
    ear: ['seed-earclips', 'kite-earclips', 'pearl-stud-earrings', 'silver-star-earrings'],
    neck: ['moon-chain', 'woven-chain', 'heart-pendant', 'velvet-choker'],
  },
};

// The clip sits on a lock of hair and floats above a bare head in the Adult raster.
export const matureFemaleHeadwearRequiringHair = ['headwear_female_wardrobe_ribbon_bow'] as const;
