export type PopupTheme = {
  accent: string;
  dark: string;
  tint: string;
  soft: string;
};

const themes = {
  blue: { accent: '#2563eb', dark: '#1d4ed8', tint: 'rgba(37, 99, 235, 0.16)', soft: '#eef4ff' },
  teal: { accent: '#0d9488', dark: '#0f766e', tint: 'rgba(13, 148, 136, 0.16)', soft: '#ecfdf8' },
  navy: { accent: '#1e3a5f', dark: '#152a45', tint: 'rgba(30, 58, 95, 0.16)', soft: '#eef3f8' },
  pink: { accent: '#db2777', dark: '#be185d', tint: 'rgba(219, 39, 119, 0.16)', soft: '#fdf2f8' },
  rose: { accent: '#e11d48', dark: '#be123c', tint: 'rgba(225, 29, 72, 0.16)', soft: '#fff1f2' },
  purple: { accent: '#7c3aed', dark: '#6d28d9', tint: 'rgba(124, 58, 237, 0.16)', soft: '#f5f3ff' },
  shoppingPurple: { accent: '#7e22ce', dark: '#6b21a8', tint: 'rgba(126, 34, 206, 0.16)', soft: '#faf5ff' },
  tealGreen: { accent: '#0f766e', dark: '#115e59', tint: 'rgba(15, 118, 110, 0.16)', soft: '#f0fdfa' },
  indigo: { accent: '#4f46e5', dark: '#4338ca', tint: 'rgba(79, 70, 229, 0.16)', soft: '#eef2ff' },
  orange: { accent: '#ea580c', dark: '#c2410c', tint: 'rgba(234, 88, 12, 0.16)', soft: '#fff7ed' },
  redOrange: { accent: '#dc3c1e', dark: '#b52d14', tint: 'rgba(220, 60, 30, 0.16)', soft: '#fef2ef' },
  darkRed: { accent: '#991b1b', dark: '#7f1d1d', tint: 'rgba(153, 27, 27, 0.16)', soft: '#fef2f2' },
  burgundy: { accent: '#881337', dark: '#6b0f2b', tint: 'rgba(136, 19, 55, 0.16)', soft: '#fdf2f5' },
  darkGray: { accent: '#374151', dark: '#1f2937', tint: 'rgba(55, 65, 81, 0.16)', soft: '#f3f4f6' },
  green: { accent: '#15803d', dark: '#166534', tint: 'rgba(21, 128, 61, 0.16)', soft: '#f0fdf4' },
  blueGray: { accent: '#475569', dark: '#334155', tint: 'rgba(71, 85, 105, 0.16)', soft: '#f1f5f9' },
  warmBrown: { accent: '#92400e', dark: '#78350f', tint: 'rgba(146, 64, 14, 0.16)', soft: '#fef8f1' },
  skyBlue: { accent: '#0284c7', dark: '#0369a1', tint: 'rgba(2, 132, 199, 0.16)', soft: '#f0f9ff' },
} as const satisfies Record<string, PopupTheme>;

export type PopupMode = 'outcome' | 'decision' | 'confirmation' | 'selection' | 'details';
export type PopupSpecial = 'enjoyment' | 'death' | 'match' | 'family' | 'friendship';
export type PopupVariant =
  | 'finances'
  | 'healthcare'
  | 'identity'
  | 'accessories'
  | 'activity'
  | 'recreation'
  | 'crime'
  | 'school'
  | 'product';

const outcomeTheme: PopupTheme = {
  accent: '#1685C5',
  dark: '#2478BD',
  tint: 'rgba(22, 133, 197, 0.14)',
  soft: '#edf6fc',
};

const categoryMap: Readonly<Record<string, PopupTheme>> = {
  'life event': themes.blue,
  life: themes.blue,
  decision: themes.blue,
  consequences: themes.blue,
  education: themes.blue,
  school: themes.blue,
  university: themes.blue,
  extracurricular: themes.teal,
  career: themes.navy,
  occupation: themes.navy,
  'professional sports': themes.redOrange,
  sports: themes.redOrange,
  'combat sports': themes.redOrange,
  'special talent': themes.indigo,
  'after dark (21+)': themes.rose,
  work: themes.navy,
  workplace: themes.navy,
  relationships: themes.pink,
  family: themes.pink,
  community: themes.pink,
  friendship: themes.pink,
  adoption: themes.pink,
  love: themes.rose,
  'love life': themes.rose,
  romance: themes.rose,
  dating: themes.rose,
  entertainment: themes.purple,
  fame: themes.redOrange,
  cinema: themes.purple,
  hobbies: themes.purple,
  'mind & body': themes.tealGreen,
  activities: themes.blue,
  lifestyle: themes.tealGreen,
  nightlife: themes.indigo,
  healthcare: themes.orange,
  health: themes.orange,
  medical: themes.orange,
  fertility: themes.orange,
  surgery: themes.redOrange,
  'plastic surgery': themes.redOrange,
  crime: themes.darkRed,
  justice: themes.burgundy,
  'crime & justice': themes.burgundy,
  prison: themes.darkGray,
  finances: themes.green,
  finance: themes.green,
  banking: themes.green,
  properties: themes.blueGray,
  property: themes.blueGray,
  'real estate': themes.blue,
  'car dealership': themes.blue,
  'motorcycle dealership': themes.blue,
  vehicles: themes.blueGray,
  vehicle: themes.blueGray,
  assets: themes.blueGray,
  shopping: themes.shoppingPurple,
  wardrobe: themes.shoppingPurple,
  style: themes.shoppingPurple,
  identity: themes.shoppingPurple,
  pets: themes.warmBrown,
  veterinary: themes.warmBrown,
  travel: themes.skyBlue,
  vacation: themes.skyBlue,
  immigration: themes.skyBlue,
};

export function resolvePopupCategory(
  eventCategory?: string,
  variant?: PopupVariant,
  special?: PopupSpecial,
): string | undefined {
  if (eventCategory) return eventCategory;
  if (special === 'match') return 'Love';
  if (special === 'family') return 'Family';
  if (special === 'friendship') return 'Relationships';
  if (special === 'death') return 'Life Event';
  if (variant === 'finances') return 'Finances';
  if (variant === 'healthcare') return 'Healthcare';
  if (variant === 'crime') return 'Crime';
  if (variant === 'school') return 'Extracurricular';
  if (variant === 'recreation') return 'Entertainment';
  if (variant === 'identity') return 'Identity';
  if (variant === 'accessories') return 'Wardrobe';
  return undefined;
}

export function resolvePopupTheme(
  category?: string,
  variant?: PopupVariant,
  special?: PopupSpecial,
  mode?: PopupMode,
): PopupTheme {
  if (mode === 'outcome') return outcomeTheme;
  if (special === 'death') return themes.darkGray;
  if (special === 'match') return themes.rose;
  if (category) {
    const key = category.trim().toLowerCase();
    if (Object.hasOwn(categoryMap, key)) return categoryMap[key]!;
  }
  if (variant === 'crime') return themes.darkRed;
  if (variant === 'school') return themes.teal;
  if (variant === 'recreation') return themes.purple;
  if (variant === 'healthcare') return themes.orange;
  if (variant === 'finances') return themes.green;
  if (variant === 'identity' || variant === 'accessories') return themes.shoppingPurple;
  if (special === 'family' || special === 'friendship') return themes.pink;
  return themes.blue;
}
