export const portraitAgeStages = [
  { id: 'infant', label: 'Infant', from: 0, previewAge: 1 },
  { id: 'child', label: 'Child', from: 3, previewAge: 7 },
  { id: 'teen', label: 'Teen', from: 12, previewAge: 15 },
  { id: 'adult', label: 'Adult', from: 18, previewAge: 24 },
  { id: 'mature', label: 'Mature', from: 45, previewAge: 55 },
  { id: 'elder', label: 'Elder', from: 65, previewAge: 75 },
] as const;

export type PortraitStage = typeof portraitAgeStages[number]['id'];

export function portraitAge(age: number): PortraitStage {
  let current: PortraitStage = portraitAgeStages[0].id;
  for (const { id, from } of portraitAgeStages) {
    if (age < from) return current;
    current = id;
  }
  return current;
}
