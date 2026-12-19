import { countryOf } from './geography.ts';
import { venueFor } from './localVenues.ts';
import type { City } from '../engine/types.ts';

export const adultMalePackStyles = ['French Crop', 'Two Block', 'Taper Fade', 'Curtains', 'Low Fade', 'Mullet'] as const;
export const adultFemalePackStyles = ['Short Wolf Cut', 'Braided Shaggy Bob', 'Butterfly Bob', 'Two-Tone Long Layers'] as const;
export const infantMalePackStyles = ['Baby Messy Fringe', 'Baby Spiky', 'Baby Textured Crop'] as const;
export const infantFemalePackStyles = ['Baby Classic Bob', 'Baby Double Buns', 'Baby Side-Swept Pixie'] as const;
export const childMalePackStyles = ['Messy Fringe', 'Spiky', 'Textured Crop'] as const;
export const childFemalePackStyles = ['Classic Bob', 'Double Buns', 'Side-Swept Pixie'] as const;
export const teenAdultMaleExpansionStyles = ['Medium Shaggy Wolf Cut', 'Messy Wavy Curtains', 'Voluminous Curly Fringe'] as const;
export const teenAdultFemaleExpansionStyles = [
  'Long Feathered Wolf Cut', 'Long Side-Swept Waves', 'Medium Hush Cut',
  'Short Ponytail Bangs', 'Tousled Shaggy Bob',
  'Fluffy Layered Bob', 'Messy Hairpin Bob', 'Feathered Scene Layers',
  'Two-Tone Wolf Bob', 'Two-Tone Half-Up Ponytail',
] as const;
export const matureElderMalePackStyles = [
  'Diffuse Thinning', 'Horseshoe Balding', 'Receding Textured Crop', 'Mature Swept Back', 'Mature Short Crop',
] as const;
export const matureElderFemalePackStyles = [
  'Layered Shoulder Waves', 'Soft Wavy Lob', 'Wispy Rounded Bob', 'Classic Swept Bouffant', 'Sleek Side Bob',
] as const;
export const expandedHairStyles = [
  ...infantMalePackStyles, ...infantFemalePackStyles,
  ...childMalePackStyles, ...childFemalePackStyles,
  ...teenAdultMaleExpansionStyles, ...teenAdultFemaleExpansionStyles,
  ...matureElderMalePackStyles, ...matureElderFemalePackStyles,
] as const;
export const newHairstyles = ['Buzz Cut', 'Side Part', 'Middle Part', 'Curly Hair', 'Wavy Hair', 'Pompadour',
  'Long Layers', 'Braided Hair', 'Ponytail', 'Bun', 'Bald', 'Shaved', ...adultMalePackStyles] as const;
export const facialHairOptions = ['Clean Shaven', 'Light Stubble', 'Heavy Stubble', 'Mustache', 'Goatee', 'Short Beard', 'Full Beard'] as const;
export const eyebrowOptions = ['Classic', 'Straight', 'Arched'] as const;
export const freckleOptions = ['None', 'Freckles'] as const;
export const maleBasicOutfits = ['Formal Suit', 'Blue Layers', 'Black Tee', 'Classic Tee', 'Hoodie', 'Gray Shirt', 'Navy Polo Rugby', 'Olive Field Jacket'] as const;
export const femaleBasicOutfits = ['Formal Suit', 'Ribbon Blouse', 'Half-Zip', 'Hoodie', 'Lace Shirt', 'Classic Tee', 'Navy Off-Shoulder'] as const;
export const femaleWardrobeArtwork = {
  'female-bape-hoodie': 'wardrobe_bape_hoodie', 'female-blue-dress': 'wardrobe_dress',
  'female-formal-shirt': 'wardrobe_formal', 'female-black-halter': 'wardrobe_halter_black',
  'female-fur-hoodie': 'wardrobe_hoodie', 'female-newjeans-jersey': 'wardrobe_newjeans',
  'female-off-shoulder': 'wardrobe_off_shoulder', 'female-sailor-tee': 'wardrobe_shirt_tee', 'female-sports-bra': 'wardrobe_sports_bra',
} as const;
export type FacialHair = typeof facialHairOptions[number];

export const routines = {
  hygiene: { title: 'Personal Hygiene', options: ['Simple daily routine', 'Prepare around my schedule'] },
  grooming: { title: 'Beauty & Grooming', options: ['Keep a basic routine', 'Set aside time for grooming'] },
  skin: { title: 'Skin Care', options: ['Gentle routine', 'Keep a regular routine'] },
  hair: { title: 'Hair Care', options: ['Basic care', 'Regular maintenance'] },
  oral: { title: 'Oral Care', options: ['Basic oral care routine', 'Structured oral care routine'] },
} as const;
export type CareHabit = keyof typeof routines;

export const styleItems = {
  'canvas-crew': { name: 'Canvas Crew', slot: 'outfit', group: 'Casual', price: 950, palette: [0x433b45, 0xa67151, 0xe9b97c] },
  'harbor-suit': { name: 'Harbor Suit', slot: 'outfit', group: 'Formal', price: 4150, palette: [0x1b2647, 0x3b5580, 0xe1eef2] },
  'track-zip': { name: 'Track Zip Top', slot: 'outfit', group: 'Sportswear', price: 1750, palette: [0x1c3844, 0x27847b, 0xc6e974] },
  'night-pass': { name: 'Night Pass Jacket', slot: 'outfit', group: 'Streetwear', price: 2350, palette: [0x382845, 0x70488b, 0xf4a8ca] },
  'shop-coat': { name: 'Workshop Coat', slot: 'outfit', group: 'Workwear', price: 1560, palette: [0x53321c, 0x936139, 0xe3bf75] },
  'festival-wrap': { name: 'Festival Wrap', slot: 'outfit', group: 'Occasion', price: 2700, palette: [0x552335, 0x9e394e, 0xffd475] },
  'velvet-collar': { name: 'Velvet Collar Jacket', slot: 'outfit', group: 'Premium', price: 7200, palette: [0x342434, 0x693d55, 0xcfac83] },
  'casual-tee': { name: 'Charcoal Raglan Tee', slot: 'outfit', group: 'Casual', price: 1150, palette: [0x222128, 0x45434b, 0xb2adb7] },
  'ferrari-jacket': { name: 'Ferrari Racing Jacket', slot: 'outfit', group: 'Premium', price: 7850, palette: [0x650e18, 0xc61820, 0xf1c75e] },
  'itadori-hoodie': { name: 'Itadori Hoodie', slot: 'outfit', group: 'Streetwear', price: 2900, palette: [0x26141e, 0x752231, 0xd77771] },
  'jester-hoodie': { name: 'Jester Hoodie', slot: 'outfit', group: 'Occasion', price: 3250, palette: [0x261820, 0x582737, 0xc495a3] },
  'korean-tshirt': { name: 'Korean Striped Shirt & Tie', slot: 'outfit', group: 'Formal', price: 2950, palette: [0x786348, 0xc5b58a, 0xf3e5c1] },
  'leather-jacket': { name: 'Black Leather Jacket', slot: 'outfit', group: 'Premium', price: 5600, palette: [0x15151a, 0x323139, 0x88818c] },
  'manchester-united': { name: 'Manchester United Jersey', slot: 'outfit', group: 'Sportswear', price: 2850, palette: [0x67111e, 0xbd172d, 0xffe8db] },
  'spidey-hoodie': { name: 'Spidey Hoodie', slot: 'outfit', group: 'Streetwear', price: 3100, palette: [0x400e1a, 0x981f2e, 0xfaede0] },
  'spidey-shirt': { name: 'Spidey Shirt', slot: 'outfit', group: 'Casual', price: 1850, palette: [0x591829, 0xc32b40, 0xf37d76] },
  'white-hoodie': { name: 'White Graphic Hoodie', slot: 'outfit', group: 'Streetwear', price: 2550, palette: [0x645e66, 0xc2b8b4, 0xf5eee4] },
  'white-sweatshirt': { name: 'White Quarter-Zip Sweatshirt', slot: 'outfit', group: 'Casual', price: 1950, palette: [0xa49580, 0xe0d7c9, 0xfff4e3] },
  'rain-crown': { name: 'Rain Crown Cap', slot: 'hat', group: 'Streetwear', price: 780, palette: [0x263249, 0x5a75a8, 0xaed0ee] },
  'lookout-hat': { name: 'Lookout Hat', slot: 'hat', group: 'Casual', price: 1100, palette: [0x453237, 0xab7356, 0xf8cda6] },
  'ducati-cap': { name: 'Ducati Corse Cap', slot: 'hat', group: 'Premium', price: 3250, palette: [0x28242e, 0x524b55, 0xc52b39] },
  'ferrari-racing-cap': { name: 'Ferrari Racing Cap', slot: 'hat', group: 'Premium', price: 3650, palette: [0x72111f, 0xc92331, 0xf9cd56] },
  'monsters-university-cap': { name: 'Monsters University Cap', slot: 'hat', group: 'Streetwear', price: 1900, palette: [0x172a69, 0x2d4baf, 0xe8edff] },
  'mugiwara-straw-hat': { name: 'Mugiwara Straw Hat', slot: 'hat', group: 'Occasion', price: 2300, palette: [0x8b4b2e, 0xcc904b, 0xf7d696] },
  'nba-snapback': { name: 'NBA Snapback', slot: 'hat', group: 'Sportswear', price: 2550, palette: [0x292531, 0xb22339, 0xf2e8e2] },
  'spidey-cap': { name: 'Spidey Cap', slot: 'hat', group: 'Streetwear', price: 2100, palette: [0x211e29, 0x464053, 0xd83b4a] },
  'tide-frames': { name: 'Tide Frames', slot: 'glasses', group: 'Formal', price: 1350, palette: [0x254743, 0x629b8c, 0xbfefdb] },
  'dusk-frames': { name: 'Dusk Shades', slot: 'glasses', group: 'Casual', price: 1520, palette: [0x352241, 0x613960, 0xe398be] },
  'seed-earclips': { name: 'Amber Ear Clips', slot: 'ear', group: 'Occasion', price: 950, palette: [0x56374c, 0xe39a48, 0xffdf90] },
  'kite-earclips': { name: 'Kite Ear Clips', slot: 'ear', group: 'Streetwear', price: 820, palette: [0x366154, 0x59b891, 0xd8f5bb] },
  'moon-chain': { name: 'Moon Pendant', slot: 'neck', group: 'Premium', price: 2050, palette: [0x68628c, 0xb5bfdb, 0xf4edcd] },
  'woven-chain': { name: 'Woven Cord', slot: 'neck', group: 'Casual', price: 620, palette: [0x784925, 0xc38258, 0xffd194] },
  'french-beret': { name: 'French Beret', slot: 'hat', group: 'Casual', price: 1250, palette: [0x22212f, 0x383849, 0x5b5c72] },
  'ribbon-headband': { name: 'Ribbon Headband', slot: 'hat', group: 'Casual', price: 750, palette: [0x602234, 0xa43b50, 0xdf7785] },
  'ribbon-bow': { name: 'Ribbon Bow', slot: 'hat', group: 'Occasion', price: 850, palette: [0x52172a, 0xa13750, 0xde7889] },
  'oval-gold-frames': { name: 'Oval Gold Frames', slot: 'glasses', group: 'Formal', price: 1650, palette: [0x765035, 0xbc9259, 0xf3d8a4] },
  'rose-clear-frames': { name: 'Rose Clear Frames', slot: 'glasses', group: 'Casual', price: 1420, palette: [0x875662, 0xc68c99, 0xf4c4c9] },
  'pearl-stud-earrings': { name: 'Pearl Stud Earrings', slot: 'ear', group: 'Formal', price: 1350, palette: [0x85858f, 0xd7d4cc, 0xfff2da] },
  'silver-star-earrings': { name: 'Silver Star Earrings', slot: 'ear', group: 'Occasion', price: 1080, palette: [0x676c81, 0xa5b4cb, 0xecf5ff] },
  'heart-pendant': { name: 'Heart Pendant', slot: 'neck', group: 'Occasion', price: 1550, palette: [0x74798a, 0xb6b9cd, 0xf1ebef] },
  'velvet-choker': { name: 'Velvet Choker', slot: 'neck', group: 'Casual', price: 780, palette: [0x24212e, 0x403e50, 0x635f75] },
  'female-bape-hoodie': { name: 'BAPE Hoodie', slot: 'outfit', group: 'Streetwear', price: 3500, palette: [0xa45c72, 0xe899a9, 0xffd2db] },
  'female-blue-dress': { name: 'Blue Dress', slot: 'outfit', group: 'Occasion', price: 3300, palette: [0x252858, 0x48588f, 0xa3bbdf] },
  'female-formal-shirt': { name: 'Formal Shirt & Tie', slot: 'outfit', group: 'Formal', price: 2450, palette: [0x6c6468, 0xc4bcb9, 0xf5ede2] },
  'female-black-halter': { name: 'Black Halter', slot: 'outfit', group: 'Casual', price: 1750, palette: [0x19181d, 0x333238, 0x61585e] },
  'female-fur-hoodie': { name: 'Fur Collar Hoodie', slot: 'outfit', group: 'Streetwear', price: 4200, palette: [0x262431, 0x4d4752, 0xe8d8c2] },
  'female-newjeans-jersey': { name: 'NewJeans Jersey', slot: 'outfit', group: 'Sportswear', price: 2550, palette: [0x303c7b, 0x8b97c0, 0xe9e8f2] },
  'female-off-shoulder': { name: 'Black Off-Shoulder', slot: 'outfit', group: 'Casual', price: 1950, palette: [0x17161b, 0x39343a, 0x69616a] },
  'female-sailor-tee': { name: 'Striped Sailor Tee', slot: 'outfit', group: 'Casual', price: 1450, palette: [0x4b729d, 0x96b9d2, 0xe9dec6] },
  'female-sports-bra': { name: 'Sports Bra', slot: 'outfit', group: 'Sportswear', price: 1550, palette: [0x1a1924, 0x434050, 0x7a7280] },
  'black-jacket': { name: 'Black Jacket', slot: 'outfit', group: 'Streetwear', price: 3850, palette: [0x16161c, 0x2f2f38, 0x6e6c78] },
  'brown-jacket': { name: 'Brown Jacket', slot: 'outfit', group: 'Casual', price: 3450, palette: [0x3d2417, 0x73462c, 0xbe8b63] },
  'planet-jacket': { name: 'Planet Jacket', slot: 'outfit', group: 'Streetwear', price: 4100, palette: [0x1c2540, 0x3b4d78, 0xb8cbe8] },
  'polo-ralph-lauren': { name: 'Polo Ralph Lauren', slot: 'outfit', group: 'Formal', price: 3650, palette: [0x1a2642, 0x354d75, 0xf2eee6] },
  'tie-tshirt': { name: 'Tie Shirt', slot: 'outfit', group: 'Formal', price: 2250, palette: [0x2a2d3a, 0x677082, 0xf2ede4] },
  'classic-tshirt': { name: 'Classic T-Shirt', slot: 'outfit', group: 'Casual', price: 1250, palette: [0x3a3d46, 0x7c828f, 0xd8dce4] },
  'ucurse-jacket': { name: 'UCurse Jacket', slot: 'outfit', group: 'Streetwear', price: 3750, palette: [0x1c1922, 0x463a52, 0xb09ec2] },
  'winter-jacket': { name: 'Winter Jacket', slot: 'outfit', group: 'Premium', price: 4650, palette: [0x232d38, 0x485b70, 0xc9d6e2] },
  'female-blouse': { name: 'Classic Blouse', slot: 'outfit', group: 'Formal', price: 2150, palette: [0x6e6668, 0xc7bfc2, 0xf7f1ec] },
  'female-blouse-vintage': { name: 'Vintage Blouse', slot: 'outfit', group: 'Occasion', price: 2650, palette: [0x614449, 0xb2878a, 0xf3e2dc] },
  'female-brown-jacket': { name: 'Brown Jacket', slot: 'outfit', group: 'Casual', price: 3450, palette: [0x452818, 0x7e4d30, 0xc9966b] },
  'female-busta-jacket': { name: 'Busta Jacket', slot: 'outfit', group: 'Streetwear', price: 3650, palette: [0x241d2e, 0x523f66, 0xc7b0db] },
  'female-ferrari': { name: 'Ferrari Racing Jacket', slot: 'outfit', group: 'Premium', price: 7850, palette: [0x650e18, 0xc61820, 0xf1c75e] },
  'female-hoodie': { name: 'Everyday Hoodie', slot: 'outfit', group: 'Streetwear', price: 2450, palette: [0x3b3d4a, 0x777c91, 0xd6dae6] },
  'female-jacket': { name: 'Cropped Jacket', slot: 'outfit', group: 'Streetwear', price: 3250, palette: [0x1e1f28, 0x434657, 0xa2a7ba] },
  'female-luxury-tee-ysl': { name: 'YSL Luxury Tee', slot: 'outfit', group: 'Premium', price: 5400, palette: [0x18181d, 0x35353e, 0xe8e4dc] },
  'female-planet-jacket': { name: 'Planet Jacket', slot: 'outfit', group: 'Streetwear', price: 4100, palette: [0x1c2540, 0x3b4d78, 0xb8cbe8] },
  'female-ralph-lauren': { name: 'Ralph Lauren Polo', slot: 'outfit', group: 'Formal', price: 3650, palette: [0x1a2642, 0x354d75, 0xf2eee6] },
  'female-spidergwen': { name: 'Spider-Gwen Hoodie', slot: 'outfit', group: 'Streetwear', price: 3100, palette: [0x241d2c, 0xc84b7a, 0xf2f0f5] },
  'female-trench-jacket': { name: 'Trench Jacket', slot: 'outfit', group: 'Premium', price: 4850, palette: [0x59422b, 0xa37f57, 0xe6cfa8] },
  'youth-choengsam-jacket': { name: 'Cheongsam Jacket', slot: 'outfit', group: 'Occasion', price: 2450, palette: [0x5e1824, 0xab2b3c, 0xf2cf7e] },
  'youth-hoodie-dogpatch': { name: 'Dogpatch Hoodie', slot: 'outfit', group: 'Streetwear', price: 1950, palette: [0x3d332c, 0x826c5c, 0xe0d2c3] },
  'youth-hoodie-miles': { name: 'Miles Hoodie', slot: 'outfit', group: 'Streetwear', price: 2350, palette: [0x1b1922, 0x8f1d2c, 0x4b5c49] },
  'youth-jacket': { name: 'Youth Jacket', slot: 'outfit', group: 'Casual', price: 1750, palette: [0x243045, 0x4a6185, 0xc4d3e8] },
  'youth-jersey-football': { name: 'Football Jersey', slot: 'outfit', group: 'Sportswear', price: 1850, palette: [0x1b3358, 0x2f5da3, 0xf2f5fa] },
  'youth-puffer-jacket': { name: 'Youth Puffer Jacket', slot: 'outfit', group: 'Streetwear', price: 2150, palette: [0x22262e, 0x4b5363, 0xc5cddb] },
  'infant-hoodie-bear': { name: 'Bear Hoodie', slot: 'outfit', group: 'Casual', price: 850, palette: [0x5c3c24, 0xa37049, 0xebd1b0] },
  'infant-puffer-jacket': { name: 'Puffer Jacket', slot: 'outfit', group: 'Casual', price: 1200, palette: [0x2c4260, 0x567ba8, 0xd4e4f5] },
  'infant-blue-hoodie': { name: 'Blue Hoodie', slot: 'outfit', group: 'Casual', price: 850, palette: [0x253e63, 0x4e7bb8, 0xcce0f7] },
  'infant-teddy-jacket': { name: 'Teddy Jacket', slot: 'outfit', group: 'Casual', price: 1150, palette: [0x61442c, 0xad7f56, 0xf0d9bd] },
} as const;
export type StyleItem = keyof typeof styleItems;
export type StyleSlot = typeof styleItems[StyleItem]['slot'];
export type StyleGroup = typeof styleItems[StyleItem]['group'];
export const styleSlots = ['outfit', 'hat', 'glasses', 'ear', 'neck'] as const satisfies readonly StyleSlot[];

export const tattoos = {
  sprig: { name: 'Fern Sprig', detail: 'Along the side of the neck', price: 1700 },
  comet: { name: 'Tiny Comet', detail: 'Just below the jaw', price: 1450 },
  waves: { name: 'Harbor Waves', detail: 'Along the base of the neck', price: 2050 },
} as const;
export const piercings = {
  stud: { name: 'Silver Stud', detail: 'At the ear lobe', price: 870 },
  ring: { name: 'Copper Ear Ring', detail: 'At the ear lobe', price: 1020 },
  gem: { name: 'Blue Gem Stud', detail: 'At the outer ear', price: 1110 },
} as const;

export const salonServices = {
  haircut: { title: 'Haircut', price: 625, age: 5, detail: 'Choose a haircut.' },
  color: { title: 'Hair Coloring', price: 1120, age: 13, detail: 'Choose a color. The new color stays visible as you age.' },
  beard: { title: 'Beard Grooming', price: 460, age: 16, detail: 'Choose a beard or shave.' },
  treatment: { title: 'Hair Treatment', price: 780, age: 8, detail: 'Supports your current hair-care routine through the next Age Up.' },
  makeup: { title: 'Makeup & Styling', price: 920, age: 13, detail: 'Add subtle color around the cheeks and eyelids until Age Up.' },
  manicure: { title: 'Manicure', price: 540, age: 8, detail: 'Nail grooming is recorded in your care history.' },
  pedicure: { title: 'Pedicure', price: 600, age: 8, detail: 'Foot and nail grooming is recorded in your care history.' },
  massage: { title: 'Massage', price: 1200, age: 13, detail: 'Book a massage and take a break.' },
  tanning: { title: 'Spray Tan', price: 1050, age: 16, detail: 'Choose a spray tan shade.' },
  waxing: { title: 'Waxing', price: 820, age: 13, detail: 'Choose an area for grooming.' },
} as const;
export type SalonService = keyof typeof salonServices;
export const spaOptions = {
  massage: [
    { label: 'Relaxation', price: 1200, effects: { stress: -3 }, result: 'I took some time to unwind.' },
    { label: 'Deep Tissue', price: 1650, effects: { stress: -4 }, result: 'I spent the session taking a break from my usual routine.' },
    { label: 'Hot Stone', price: 1950, effects: { stress: -5 }, result: 'The quiet session helped me slow down.' },
  ],
  tanning: [
    { label: 'Light', price: 1050, effects: { looks: 1 }, result: 'I chose a subtle finish.' },
    { label: 'Bronze', price: 1320, effects: { looks: 1 }, result: 'I booked a warm bronze finish.' },
    { label: 'Deep', price: 1580, effects: { looks: 1 }, result: 'I chose a deeper finish.' },
  ],
  waxing: [
    { label: 'Eyebrows', price: 820, effects: { looks: 1 }, result: 'I had my brows tidied.' },
    { label: 'Arms', price: 1220, effects: { looks: 1 }, result: 'I had my arms waxed.' },
    { label: 'Legs', price: 1650, effects: { looks: 1 }, result: 'I had my legs waxed.' },
  ],
} as const;
const barberServices = ['haircut', 'beard', 'color', 'treatment'] as const satisfies readonly SalonService[];
const studioServices = ['haircut', 'color', 'treatment', 'makeup', 'manicure', 'pedicure', 'massage', 'tanning', 'waxing'] as const satisfies readonly SalonService[];
export const salonProviders = {
  corner: { name: 'Corner Barbers', scale: 1, focus: 'Precise cuts and beard work', treatmentSupport: 6, services: barberServices },
  studio: { name: 'Moss & Mirror Studio', scale: 1.22, focus: 'Color, styling and extended hair maintenance', treatmentSupport: 12, services: studioServices },
} as const;
export type SalonProvider = keyof typeof salonProviders;
const providerDistricts: Partial<Record<City, string>> = { 'Alder Bay': 'Harbor', Bellmere: 'Market', Northwick: 'Station' };
export const salonLocation = (city: City, id: SalonProvider) => countryOf(city) === 'veyra' ? `${salonProviders[id].name} · ${providerDistricts[city]}` :
  `${venueFor(city, 'salon').name} · ${salonProviders[id].name}`;
