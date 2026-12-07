export type PetCoatVariant = 'classic' | 'white';
export type PetPortraitFraming = 'head' | 'full-body';

export const petSpecies = {
  dog: {
    name: 'Dog', plural: 'Dogs', icon: 'dogWalk', folder: 'dogs', category: 'domestic',
    babyStage: 'Puppy', youngUntil: 2, largeYoungUntil: 3, seniorFactor: 0.74, largeSeniorFactor: 0.68, minSeniorAge: 6,
    socialNeed: 'normal', preventiveEligible: true, habitatLabel: 'Home',
  },
  cat: {
    name: 'Cat', plural: 'Cats', icon: 'cat', folder: 'cats', category: 'domestic',
    babyStage: 'Kitten', youngUntil: 2, largeYoungUntil: 2, seniorFactor: 0.78, largeSeniorFactor: 0.78, minSeniorAge: 9,
    socialNeed: 'normal', preventiveEligible: true, habitatLabel: 'Home',
  },
  rabbit: {
    name: 'Rabbit', plural: 'Rabbits', icon: 'rabbit', folder: 'rabbits', category: 'domestic',
    babyStage: 'Kit', youngUntil: 1, largeYoungUntil: 1, seniorFactor: 0.72, largeSeniorFactor: 0.72, minSeniorAge: 6,
    socialNeed: 'normal', preventiveEligible: true, habitatLabel: 'Hutch & Pen',
  },
  hamster: {
    name: 'Hamster', plural: 'Hamsters', icon: 'hamster', folder: 'hamsters', category: 'domestic',
    babyStage: 'Pup', youngUntil: 1, largeYoungUntil: 1, seniorFactor: 0.68, largeSeniorFactor: 0.68, minSeniorAge: 2,
    socialNeed: 'solitary', preventiveEligible: false, habitatLabel: 'Habitat',
  },
  bird: {
    name: 'Bird', plural: 'Birds', icon: 'bird', folder: 'birds', category: 'domestic',
    babyStage: 'Chick', youngUntil: 1, largeYoungUntil: 1, seniorFactor: 0.75, largeSeniorFactor: 0.75, minSeniorAge: 6,
    socialNeed: 'social', preventiveEligible: false, habitatLabel: 'Cage & Perch',
  },
  'guinea-pig': {
    name: 'Guinea Pig', plural: 'Guinea Pigs', icon: 'guineaPig', folder: 'guinea-pigs', category: 'domestic',
    babyStage: 'Pup', youngUntil: 1, largeYoungUntil: 1, seniorFactor: 0.72, largeSeniorFactor: 0.72, minSeniorAge: 4,
    socialNeed: 'social', preventiveEligible: false, habitatLabel: 'Enclosure',
  },
  lion: {
    name: 'Lion', plural: 'Lions', icon: 'lion', folder: 'lions', category: 'exotic',
    babyStage: 'Cub', youngUntil: 2, largeYoungUntil: 3, seniorFactor: 0.72, largeSeniorFactor: 0.72, minSeniorAge: 10,
    socialNeed: 'managed', preventiveEligible: false, habitatLabel: 'Wildlife Sanctuary',
  },
  tiger: {
    name: 'Tiger', plural: 'Tigers', icon: 'tiger', folder: 'tigers', category: 'exotic',
    babyStage: 'Cub', youngUntil: 2, largeYoungUntil: 3, seniorFactor: 0.72, largeSeniorFactor: 0.72, minSeniorAge: 10,
    socialNeed: 'managed', preventiveEligible: false, habitatLabel: 'Wildlife Sanctuary',
  },
} as const;

export type PetSpecies = keyof typeof petSpecies;
export const petSpeciesIds = ['dog', 'cat', 'rabbit', 'hamster', 'bird', 'guinea-pig', 'lion', 'tiger'] as const;
export const domesticPetSpeciesIds = ['dog', 'cat', 'rabbit', 'hamster', 'bird', 'guinea-pig'] as const;
export const exoticPetSpeciesIds = ['lion', 'tiger'] as const;
export const isPetSpecies = (value: unknown): value is PetSpecies => petSpeciesIds.some((id) => id === value);
export const isDomesticSpecies = (species: PetSpecies) => petSpecies[species].category === 'domestic';
export const isExoticSpecies = (species: PetSpecies) => petSpecies[species].category === 'exotic';

function breed<const Id extends string>(
  id: Id, species: PetSpecies, name: string, description: string,
  size: 'Small' | 'Medium' | 'Large', lifespan: readonly [number, number],
  [intelligence, energy, friendliness, trainability, independence, grooming, vulnerability]: readonly [number, number, number, number, number, number, number],
  [adoptionFee, purchasePrice, annualCare]: readonly [number, number, number],
  marketWeight: number, shelterWeight: number, variation = 18, framing: PetPortraitFraming = 'head',
) {
  return {
    id, species, name, description, size, lifespan, portraitKey: id, framing,
    tendencies: { intelligence, energy, friendliness, trainability, independence, grooming, vulnerability },
    adoptionFee, purchasePrice, annualCare, marketWeight, shelterWeight, variation,
  };
}

// Ratings are centered on 0–100 tendencies. Prices use integer cents.
export const petBreeds = [
  breed('golden-retriever', 'dog', 'Golden Retriever', 'Social, gentle and quick to learn', 'Large', [10, 12],
    [78, 73, 90, 87, 32, 56, 57], [3800, 17800, 5200], 12, 4),
  breed('german-shepherd', 'dog', 'German Shepherd', 'Alert, loyal and eager to work', 'Large', [9, 13],
    [88, 84, 64, 89, 52, 52, 61], [3700, 15600, 5400], 11, 6),
  breed('siberian-husky', 'dog', 'Siberian Husky', 'High-energy and independent', 'Large', [12, 15],
    [76, 93, 71, 54, 85, 65, 41], [3900, 16400, 6000], 8, 4),
  breed('shiba-inu', 'dog', 'Shiba Inu', 'Alert, independent and strong-willed', 'Medium', [13, 16],
    [72, 67, 52, 44, 90, 44, 39], [4000, 18800, 4200], 7, 2),
  breed('chihuahua', 'dog', 'Chihuahua', 'Small, attentive and often long-lived', 'Small', [14, 17],
    [65, 60, 56, 55, 64, 28, 46], [2600, 9000, 2900], 11, 10),
  breed('beagle', 'dog', 'Beagle', 'Friendly, curious and always exploring', 'Medium', [12, 15],
    [68, 81, 82, 59, 69, 27, 42], [2800, 11200, 3500], 10, 8),
  breed('poodle', 'dog', 'Poodle', 'Highly trainable with a coat that needs regular care', 'Medium', [12, 16],
    [93, 72, 74, 91, 48, 93, 47], [3800, 20500, 6100], 8, 3),
  breed('mixed-breed', 'dog', 'Mixed Breed', 'Temperament and care needs vary by individual', 'Medium', [10, 16],
    [64, 65, 70, 65, 57, 45, 43], [1400, 6100, 3800], 12, 28, 30),
  breed('british-shorthair', 'cat', 'British Shorthair', 'Calm and comfortable with time alone', 'Medium', [12, 17],
    [68, 42, 66, 48, 77, 42, 46], [3400, 14200, 3500], 9, 5),
  breed('persian', 'cat', 'Persian', 'Quiet with a coat that needs frequent brushing', 'Medium', [12, 16],
    [64, 36, 65, 44, 65, 96, 70], [3800, 16700, 4800], 7, 3),
  breed('maine-coon', 'cat', 'Maine Coon', 'Large, outgoing and playful', 'Large', [11, 15],
    [78, 62, 85, 65, 53, 76, 54], [4100, 18800, 5200], 8, 3),
  breed('siamese', 'cat', 'Siamese', 'Active, vocal and drawn to company', 'Medium', [13, 18],
    [85, 78, 81, 73, 41, 32, 47], [3300, 12200, 3400], 9, 5),
  breed('ragdoll', 'cat', 'Ragdoll', 'Gentle, affectionate and relaxed', 'Large', [12, 17],
    [69, 38, 91, 59, 39, 66, 48], [3600, 16200, 4400], 8, 3),
  breed('bengal', 'cat', 'Bengal', 'Inquisitive and particularly energetic', 'Medium', [12, 16],
    [86, 92, 62, 73, 73, 32, 47], [4200, 21000, 4700], 6, 2),
  breed('domestic-shorthair', 'cat', 'Domestic Shorthair', 'Adaptable with a wide range of temperaments', 'Medium', [12, 18],
    [65, 62, 68, 53, 69, 26, 36], [1200, 4900, 2500], 12, 30, 30),
  breed('domestic-longhair', 'cat', 'Domestic Longhair', 'Varied temperament with regular coat care', 'Medium', [12, 18],
    [64, 59, 68, 51, 68, 74, 39], [1600, 5600, 3300], 11, 21, 28),
  breed('holland-lop', 'rabbit', 'Holland Lop', 'Gentle, affectionate and easygoing', 'Small', [8, 12],
    [64, 56, 82, 62, 46, 52, 50], [1800, 6800, 2400], 12, 10, 18, 'head'),
  breed('netherland-dwarf', 'rabbit', 'Netherland Dwarf', 'Tiny, alert and spirited', 'Small', [8, 12],
    [66, 72, 58, 54, 68, 34, 52], [1600, 6400, 2100], 10, 8, 18, 'full-body'),
  breed('lionhead', 'rabbit', 'Lionhead', 'Playful with a fluffy mane that needs regular brushing', 'Small', [7, 10],
    [62, 64, 74, 58, 52, 78, 54], [1900, 7200, 2600], 9, 7, 18, 'full-body'),
  breed('syrian-hamster', 'hamster', 'Syrian Hamster', 'Solitary, calm and active in the evening', 'Small', [2, 3],
    [48, 66, 56, 30, 86, 22, 56], [600, 1800, 900], 14, 8, 16, 'full-body'),
  breed('winter-white-hamster', 'hamster', 'Winter White Hamster', 'Small, quick and curious', 'Small', [2, 3],
    [46, 74, 60, 28, 74, 20, 58], [700, 2200, 950], 11, 5, 16, 'full-body'),
  breed('budgerigar', 'bird', 'Budgerigar', 'Cheerful, social and quick to mimic cues', 'Small', [7, 12],
    [74, 72, 78, 72, 44, 24, 52], [900, 2600, 1300], 14, 10, 18, 'full-body'),
  breed('cockatiel', 'bird', 'Cockatiel', 'Affectionate, vocal and enjoys whistling cues', 'Small', [12, 18],
    [80, 64, 84, 78, 38, 28, 48], [2200, 8400, 2100], 10, 6, 18, 'full-body'),
  breed('lovebird', 'bird', 'Lovebird', 'Energetic, bold and deeply social', 'Small', [10, 15],
    [76, 82, 76, 66, 48, 24, 50], [1800, 6900, 1800], 9, 5, 18, 'full-body'),
  breed('american-guinea-pig', 'guinea-pig', 'American Guinea Pig', 'Gentle, vocal and happiest with company', 'Small', [5, 8],
    [56, 58, 84, 42, 34, 30, 54], [1200, 3400, 1700], 13, 11, 18, 'full-body'),
  breed('abyssinian-guinea-pig', 'guinea-pig', 'Abyssinian Guinea Pig', 'Lively and curious with a rosetted coat', 'Small', [5, 8],
    [58, 66, 80, 44, 38, 62, 54], [1400, 4100, 1900], 10, 7, 18, 'full-body'),
  breed('lion', 'lion', 'Lion', 'Big cat cared for in a licensed wildlife sanctuary', 'Large', [12, 16],
    [76, 68, 44, 24, 90, 36, 44], [0, 185000, 42000], 0, 0, 14, 'head'),
  breed('tiger', 'tiger', 'Tiger', 'Solitary big cat cared for in a licensed wildlife sanctuary', 'Large', [14, 18],
    [80, 74, 38, 22, 94, 38, 46], [0, 220000, 48000], 0, 0, 14, 'head'),
] as const;

export type PetBreed = typeof petBreeds[number];
export type PetBreedId = PetBreed['id'];
export const petBreedFor = (id: unknown) => petBreeds.find((breed) => breed.id === id);

export function petPortraitKey(species: PetSpecies, breedId: PetBreedId, sex?: 'Female' | 'Male', variant?: PetCoatVariant) {
  if (species === 'lion') return sex === 'Female' ? 'female_lion' : 'male_lion';
  if (species === 'tiger') return variant === 'white' ? 'white-tiger' : 'tiger';
  return petBreedFor(breedId)?.portraitKey ?? breedId;
}

export function petBreedDisplayName(breedItem: Pick<PetBreed, 'id' | 'name'>, variant?: PetCoatVariant) {
  return breedItem.id === 'tiger' && variant === 'white' ? 'White Tiger' : breedItem.name;
}
