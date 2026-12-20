export const colors = {
  white: '#FFFFFF', paper: '#F5F8FC', blue: '#6CAAE8', pressed: '#5195DD',
  softBlue: '#EAF4FF', accent: '#347EC7', ink: '#20334D', muted: '#54677E',
  secondary: '#718096', line: '#E2E8F0', action: '#2364A1', actionPressed: '#1D568D',
  success: '#70BBA3', warning: '#E5B65C', danger: '#D97C83', disabled: '#CBD5E1',
  errorText: '#8C3541', errorSurface: '#FDF0F2', greenText: '#326D5D',
  lavender: '#A094D7', blueRule: '#CDDEF0',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const emoji = {
  life: '📖', career: '💼', relationships: '🤝', age: '➕', assets: '💰', activities: '🎲',
  world: '🌍', settings: '⚙️', school: '🏫', classroom: '👥', study: '📚', family: '🏡', tree: '🌳',
  bank: '💵', health: '❤️', rest: '🛌', walk: '🚶', art: '🎨',
  new: '🌱', continue: '▶️', save: '💾', load: '📂', back: '◀️', accept: '✅',
  decline: '↩️', close: '✖️', trophy: '🏆', history: '📜', stats: '📊', custom: '✍️',
  random: '🎲', location: '📍', support: '🤝', talk: '🗣️', home: '🏠', delete: '🗑️',
  phone: '☎️', smartphone: '📱', options: '🔹', calendar: '📅', person: '👤', gender: '⚥', next: '➡️',
  university: '🎓', vocational: '🛠️', exam: '📝', library: '📖', extracurricular: '🏅',
  hair: '✂️', gift: '🎁', thanks: '😊', compliment: '🙌', together: '🎟️', guidance: '🧭',
  insult: '😤', prank: '😜', coffee: '☕', work: '📋', search: '🔎', harder: '📈', hours: '🕰️', exit: '🚪', retire: '🌿',
  laptop: '💻', computer: '🖥️', medical: '🩺', blueprint: '📐', files: '🗃️', calculator: '🧮',
  ambulance: '🚑', eye: '👁️', thoughts: '🧠', blood: '🩸', syringe: '💉',
  hat: '🧢', glasses: '👓', adoption: '🧸', surgery: '✂️', nose: '👃',
  dogWalk: '🐕', cat: '🐈', rabbit: '🐇', hamster: '🐹', bird: '🐦', guineaPig: '🐹', lion: '🦁', tiger: '🐯', pet: '🐾',
  dna: '🧬', specimen: '🥛', microscope: '🔬', clown: '🤡', lightning: '⚡', eggplant: '🍆',
  mirror: '🪞', ruler: '📏', bandage: '🩹', blouse: '👚', shirt: '👕',
  court: '⚖️', restaurant: '🍽️', cooking: '🍳', cart: '🛒', camera: '🎥',
  purse: '👛', paintbrush: '🖌️', package: '📦', megaphone: '📣', fist: '👊', receipt: '🧾', hammer: '🔨',
  car: '🚗', motorcycle: '🏍️',
  rose: '🌹', loveLetter: '💌', ring: '💍', brokenHeart: '💔', bottle: '🍼', baby: '👶', pregnancy: '🤰',
  star: '🌟', datingPhone: '📲', pride: '🏳️‍🌈', blackHeart: '🖤',
  remembrance: '🕯️',
  football: '⚽', basketball: '🏀', volleyball: '🏐', tennis: '🎾', swimming: '🏊', running: '👟', martialArts: '🥋',
  guitar: '🎸', piano: '🎹', violin: '🎻', drums: '🥁', singing: '🎤', drawing: '✏️',
  photography: '📷', acting: '🎭', math: '📐', leadership: '🧑‍💼', chess: '♟️', languages: '💬',
  fitness: '🏋️', meditation: '🧘', food: '🥗', cinema: '🎬', park: '🌳', train: '🚆', music: '🎵', vacation: '✈️', passport: '🛂',
  nightlife: '🌙', beer: '🍺', dance: '🕺', party: '🎉', fire: '🔥',
  wash: '🧼', tooth: '🦷', makeup: '💄', nails: '💅', foot: '🦶', necklace: '📿', massage: '💆', sun: '☀️',
  news: '📰',
  download: '📥', upload: '📤', savings: '🏦', key: '🔑', build: '🧱', repair: '🔧', bonds: '📜',
  flagAu: '🇦🇺', flagCn: '🇨🇳', flagFr: '🇫🇷', flagDe: '🇩🇪', flagId: '🇮🇩',
  flagIt: '🇮🇹', flagJp: '🇯🇵', flagKr: '🇰🇷', flagGb: '🇬🇧', flagUs: '🇺🇸', flagVeyra: '🗺️',
  soundOn: '🔊', soundOff: '🔇', crown: '👑', cocktail: '🍸', yacht: '🛥️', gem: '💎', sparkle: '✨',
  medal: '🎖️', spy: '🕵️', headstone: '🪦', ribbon: '🎗️', shield: '🛡️',
} as const;
export type Emoji = keyof typeof emoji;
