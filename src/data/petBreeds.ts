export const petSpecies = {
  dog: { name: 'Dog', plural: 'Dogs', icon: 'dogWalk', folder: 'dogs' },
  cat: { name: 'Cat', plural: 'Cats', icon: 'cat', folder: 'cats' },
} as const;

export type PetSpecies = keyof typeof petSpecies;
export const petSpeciesIds = ['dog', 'cat'] as const;
export const isPetSpecies = (value: unknown): value is PetSpecies => petSpeciesIds.some((id) => id === value);

function breed<const Id extends string>(
  id: Id, species: PetSpecies, name: string, description: string,
  size: 'Small' | 'Medium' | 'Large', lifespan: readonly [number, number],
  [intelligence, energy, friendliness, trainability, independence, grooming, vulnerability]: readonly [number, number, number, number, number, number, number],
  [adoptionFee, purchasePrice, annualCare]: readonly [number, number, number],
  marketWeight: number, shelterWeight: number, variation = 18,
) {
  return {
    id, species, name, description, size, lifespan, portraitKey: id,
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
] as const;

export type PetBreed = typeof petBreeds[number];
export type PetBreedId = PetBreed['id'];
export const petBreedFor = (id: unknown) => petBreeds.find((breed) => breed.id === id);
