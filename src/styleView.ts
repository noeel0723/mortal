import { facialHairOptions, femaleWardrobeArtwork, piercings, routines, salonLocation, salonProviders, salonServices, styleItems, tattoos } from './data/personalStyle';
import type { CareHabit, SalonProvider, SalonService, StyleItem } from './data/personalStyle';
import { noAccessories } from './engine/appearance';
import { basicOutfitLabels, serviceOptions, styleQuote } from './engine/personalStyle';
import type { StyleAction } from './engine/personalStyle';
import type { Life } from './engine/types';
import { money } from './i18n/en';
import { cosmeticProgress } from './personalCareView';
import type { Emoji } from './theme/tokens';

export const styleScreens = {
  'my-appearance': 'My Appearance', 'facial-hair': 'Facial Hair', wardrobe: 'Wardrobe', 'accessory-shop': 'Accessory Shop',
  'tattoo-piercing': 'Tattoo & Piercing', 'appearance-history': 'Appearance History', hygiene: 'Personal Hygiene',
  salon: 'Barbershop & Salon', 'skin-hair': 'Skin & Hair Care', oral: 'Oral Care', beauty: 'Beauty & Grooming', routines: 'Care Routine',
};
export type StyleScreen = keyof typeof styleScreens;
export function styleScreen(key?: string): StyleScreen {
  return key && Object.hasOwn(styleScreens, key) ? key as StyleScreen : 'my-appearance';
}
type Link = { screen: StyleScreen; icon: Emoji; detail: string };
export const appearanceLinks: readonly Link[] = [
  { screen: 'my-appearance', icon: 'mirror', detail: 'Review your current style' },
  { screen: 'facial-hair', icon: 'person', detail: 'Style your facial hair' },
  { screen: 'wardrobe', icon: 'shirt', detail: 'Shop and dress' },
  { screen: 'tattoo-piercing', icon: 'art', detail: 'Visit a body art studio' },
  { screen: 'appearance-history', icon: 'history', detail: 'Review significant changes' },
];
export const personalStyleLinks: readonly Link[] = [
  { screen: 'hygiene', icon: 'wash', detail: 'Set daily habits' },
  { screen: 'salon', icon: 'hair', detail: 'Browse local services' },
  { screen: 'skin-hair', icon: 'bottle', detail: 'Set care habits' },
  { screen: 'oral', icon: 'tooth', detail: 'Manage oral care' },
  { screen: 'beauty', icon: 'makeup', detail: 'Groom and style' },
  { screen: 'routines', icon: 'calendar', detail: 'Review your routines' },
];

type Choice = { label: string; action: StyleAction };
export type StyleRow = { title: string; detail: string; icon: Emoji; choices: Choice[]; visual?: boolean };
type StyleGroupView = {
  title: string;
  rows?: StyleRow[];
  values?: { label: string; value: string }[];
};
const salonIcons = {
  haircut: 'hair', color: 'art', beard: 'person', treatment: 'bottle', makeup: 'makeup', manicure: 'nails', pedicure: 'foot',
  massage: 'massage', tanning: 'sun', waxing: 'wash',
} satisfies Record<SalonService, Emoji>;
const routineIcons = { hygiene: 'wash', grooming: 'mirror', skin: 'bottle', hair: 'hair', oral: 'tooth' } satisfies Record<CareHabit, Emoji>;
const itemIcons = { outfit: 'shirt', hat: 'hat', glasses: 'glasses', ear: 'ring', neck: 'necklace' } as const;

function routineRow(life: Life, habit: CareHabit): StyleRow {
  const { title, options } = routines[habit];
  const current = life.personalCare?.style?.routines?.[habit];
  return { title, icon: routineIcons[habit], detail: current ?
    `${options[current.option]} · ${current.consistency}% consistency · Since ${current.since}` : 'No routine selected',
    choices: [
      ...options.map((label, option) => ({ label, action: { type: 'personal-style' as const, change: 'routine' as const, habit, option } })),
      ...(current ? [{ label: 'End Routine', action: { type: 'personal-style' as const, change: 'routine' as const, habit } }] : []),
    ] };
}

function salonRow(provider: SalonProvider, service: SalonService): StyleRow {
  const options = serviceOptions(service);
  const serviceInfo = salonServices[service];
  const select = (label: string, option?: string): Choice => ({ label, action: { type: 'personal-style', change: 'salon', provider, service, option } });
  const choices = options.length ? options.map((option) => select(option, option)) : [select(serviceInfo.title)];
  return { title: serviceInfo.title, icon: salonIcons[service], detail: service === 'treatment' ?
    (provider === 'studio' ? 'Extended maintenance for your hair care routine' : 'Basic maintenance for your hair care routine') : serviceInfo.detail,
    choices, visual: service === 'haircut' || service === 'color' || service === 'beard' || service === 'makeup' };
}

export const salonSpaMenu = [
  { ...salonRow('corner', 'haircut'), title: 'Barber', detail: 'Choose a hairstyle', field: 'Hairstyle', confirm: 'Book a haircut' },
  { ...salonRow('studio', 'color'), title: 'Dye Job', detail: 'Choose a hair color', field: 'Hair color', confirm: 'Dye my hair' },
  { ...salonRow('studio', 'massage'), detail: 'Take time to unwind', field: 'Massage type', confirm: 'Book a massage' },
  { ...salonRow('studio', 'manicure'), title: 'Nail Salon', detail: 'Get your nails done', field: 'Nail service', confirm: 'Book nail care',
    choices: [...salonRow('studio', 'manicure').choices, ...salonRow('studio', 'pedicure').choices] },
  { ...salonRow('studio', 'tanning'), title: 'Tanning Salon', detail: 'Choose a spray tan', field: 'Shade', confirm: 'Book a spray tan' },
  { ...salonRow('studio', 'waxing'), title: 'Waxing Salon', detail: 'Book a waxing service', field: 'Area', confirm: 'Book waxing' },
] as const;

function catalogRows(life: Life, items: StyleItem[]): StyleRow[] {
  return items.map((id) => {
    const item = styleItems[id];
    const owned = life.personalCare?.style?.owned?.[id];
    const equipped = life.character.appearance.wear?.[item.slot] === id;
    const action: StyleAction = owned ? { type: 'personal-style', change: 'wear', slot: item.slot, item: equipped ? undefined : id } :
      { type: 'personal-style', change: 'buy', item: id };
    return { title: item.name, icon: itemIcons[item.slot], visual: true,
      detail: owned ? `${equipped ? 'Equipped' : 'Owned'} since ${owned.year} · Paid ${money(owned.paid)}` :
        `${item.group} · ${money(styleQuote(life, action).fee)}`,
      choices: [{ label: owned ? equipped ? 'Unequip' : 'Equip' : item.slot === 'outfit' ? 'Buy for Wardrobe' : 'Buy Accessory', action }] };
  });
}

const itemIds = Object.keys(styleItems) as StyleItem[];
export function styleGroups(life: Life, screen: StyleScreen, supportedOutfits?: Readonly<Record<string, unknown>>,
  basicLabels: readonly string[] = basicOutfitLabels(life.character),
): StyleGroupView[] {
  const app = life.character.appearance;
  switch (screen) {
    case 'hygiene': return [{ title: 'Daily Care', rows: [routineRow(life, 'hygiene')] }];
    case 'oral': return [{ title: 'Daily Care', rows: [routineRow(life, 'oral')] }];
    case 'routines': {
      const recent = Object.entries(life.personalCare?.style?.services ?? {}).sort((a, b) => b[1] - a[1]);
      return [
        { title: 'Daily Routines', rows: (Object.keys(routines) as CareHabit[]).map((habit) => routineRow(life, habit)) },
        ...(recent.length ? [{ title: 'Latest Salon Visits', values: recent.map(([id, year]) => ({
          label: salonServices[id as SalonService].title, value: String(year),
        })) }] : []),
      ];
    }
    case 'skin-hair': return [
      { title: 'Daily Care', rows: [routineRow(life, 'skin'), routineRow(life, 'hair')] },
      { title: 'Optional Services', rows: [salonRow('studio', 'treatment')] },
    ];
    case 'beauty': return [
      { title: 'Daily Grooming', rows: [routineRow(life, 'grooming')] },
      { title: salonLocation(life.character.city, 'studio'), rows: ['makeup', 'manicure', 'pedicure'].map((service) =>
        salonRow('studio', service as SalonService)) },
    ];
    case 'salon': return (Object.keys(salonProviders) as SalonProvider[]).map((provider) => ({
      title: salonLocation(life.character.city, provider),
      values: [{ label: 'Specialty', value: salonProviders[provider].focus }],
      rows: salonProviders[provider].services.map((service) => salonRow(provider, service)),
    }));
    case 'facial-hair': return [{ title: 'Current Style', rows: [{
      title: 'Choose Facial Hair', detail: app.beard ?? 'Clean Shaven', icon: 'person', visual: true,
      choices: facialHairOptions.map((beard) => ({ label: beard, action: { type: 'personal-style', change: 'beard', beard } })),
    }] }];
    case 'wardrobe': {
      const owned = life.personalCare?.style?.owned;
      const available = itemIds.filter((id) => styleItems[id].slot === 'outfit' &&
        (owned?.[id] || (supportedOutfits ? Object.hasOwn(supportedOutfits, id) : !Object.hasOwn(femaleWardrobeArtwork, id))));
      return [
        { title: 'Basic Outfits', rows: [{ title: 'Change Basic Outfit', detail: app.wear?.outfit ? 'Optional outfit equipped' : (basicLabels[app.outfit] ?? basicLabels[app.outfit % basicLabels.length] ?? basicLabels[0]!),
          icon: 'shirt', visual: true, choices: basicLabels.map((label, index) =>
            ({ label, action: { type: 'personal-style', change: 'outfit', index } })) }] },
        { title: 'Clothing', rows: catalogRows(life, available) },
      ];
    }
    case 'accessory-shop': return [{ title: 'Optional Accessories', rows: catalogRows(life, itemIds.filter((id) => styleItems[id].slot !== 'outfit')) }];
    case 'tattoo-piercing': return [
      { title: 'Tattoos', rows: (Object.keys(tattoos) as (keyof typeof tattoos)[]).map((design) => ({
          title: tattoos[design].name, detail: design === app.tattoo ? 'Current tattoo' : tattoos[design].detail, icon: 'art', visual: true,
          choices: [{ label: design === app.tattoo ? 'Remove Tattoo' : app.tattoo ? 'Change Tattoo' : 'Add Tattoo',
            action: design === app.tattoo ? { type: 'personal-style', change: 'tattoo' } : { type: 'personal-style', change: 'tattoo', design } }],
      })) },
      { title: 'Piercings', rows: (Object.keys(piercings) as (keyof typeof piercings)[]).map((design) => ({
        title: piercings[design].name, detail: design === app.piercing ? 'Current piercing' : piercings[design].detail, icon: 'ring', visual: true,
        choices: [{ label: design === app.piercing ? 'Remove Piercing' : app.piercing ? 'Change Piercing' : 'Add Piercing',
          action: design === app.piercing ? { type: 'personal-style', change: 'piercing' } : { type: 'personal-style', change: 'piercing', design } }],
      })) },
    ];
    case 'appearance-history': {
      const history = life.personalCare?.style?.history ?? [];
      const procedures = cosmeticProgress(life).history;
      return [
        { title: 'Style Milestones', values: history.length ? history.slice().reverse().map(({ year, kind, detail }) => ({
          label: `${year} · ${historyLabels[kind]}`, value: detail,
        })) : [{ label: 'Style milestones', value: 'None recorded' }] },
        ...(procedures.length ? [{ title: 'Cosmetic Procedures', values: procedures }] : []),
      ];
    }
    case 'my-appearance': {
      const equipped = (slot: 'hat' | 'glasses' | 'outfit' | 'ear' | 'neck', fallback: string) =>
        app.wear?.[slot] ? styleItems[app.wear[slot]!].name : fallback;
      const accessories = app.accessories ?? noAccessories;
      return [{ title: 'Current Style', values: [
        { label: 'Hair', value: `${app.hair} · ${app.hairColor}` },
        { label: 'Facial Hair', value: app.beard ?? 'Clean Shaven' },
        { label: 'Outfit', value: equipped('outfit', basicLabels[app.outfit] ?? basicLabels[app.outfit % basicLabels.length] ?? basicLabels[0]!) },
        { label: 'Hat', value: equipped('hat', accessories.hat) },
        { label: 'Eyewear', value: equipped('glasses', accessories.glasses) },
        { label: 'Earwear', value: app.piercing ? piercings[app.piercing].name : equipped('ear', 'None') },
        { label: 'Neckwear', value: equipped('neck', 'None') },
        { label: 'Tattoo', value: app.tattoo ? tattoos[app.tattoo].name : 'None' },
      ] }];
    }
  }
}

const historyLabels = { hairstyle: 'Hairstyle', 'facial-hair': 'Facial Hair', style: 'Style', tattoo: 'Tattoo', piercing: 'Piercing' };
export function defaultChoice(life: Life, row: StyleRow) {
  const index = row.choices.findIndex(({ action }) => !styleQuote(life, action).issue);
  return index === -1 ? 0 : index;
}

export function careClinicalLink(screen: StyleScreen): string | undefined {
  if (screen === 'oral') return 'Dental Care';
  if (screen === 'skin-hair') return 'Dermatology via Medical Specialists';
  if (screen === 'tattoo-piercing') return 'Doctors';
  return undefined;
}
