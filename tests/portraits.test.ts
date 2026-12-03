import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { eventById } from '../src/data/events.ts';
import { adultMalePackStyles } from '../src/data/personalStyle.ts';
import { genders } from '../src/data/veyra.ts';
import { appearanceOptions, contactIdentity, creationAppearance, generateAppearance } from '../src/engine/appearance.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { currentClass } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import { drawFringe, drawHairBehind } from '../src/portraits/hairArt.ts';
import { pixelCanvas } from '../src/portraits/pixels.ts';
import { portraitAge, portraitSize, portraitSrc } from '../src/portraits/portrait.ts';
import { portraitSurface } from '../src/portraits/portraitSurface.ts';
import type { Action, Life } from '../src/engine/types.ts';

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

test('faces can be edited at birth and hair changes cannot edit those features later', () => {
  const life = createLife(85);
  const original = structuredClone(life.character);
  const customized = act(life, { type: 'change-appearance', choices: { ...creationAppearance, hair: 'Long', eyes: 'Sharp', nose: 'Wide', mouth: 'Full' } });
  assert.equal(customized.character.appearance.hair, 'Long');
  assert.equal(customized.character.appearance.eyes, 'Sharp');
  assert.deepEqual(life.character, original);
  assert.equal(customized.character.genetics?.traits.eyes, 'Sharp');
  assert.equal(customized.random, life.random);
  const older = act(customized, { type: 'age' });
  assert.match(advance(older, { type: 'change-appearance', choices: creationAppearance }).error ?? '', /first Age Up/);
  const forgedHair = { hair: 'Bob', hairColor: 'Honey', eyes: 'Round', nose: 'Button', mouth: 'Small' } as const;
  const saved = act(older, { type: 'change-hair', choices: forgedHair });
  assert.deepEqual(saved.character.appearance, { ...customized.character.appearance, hair: 'Bob', hairColor: 'Honey', dyed: true });
  assert.deepEqual(saved.character.genetics, customized.character.genetics);
  assert.equal(saved.random, older.random);
  assert.equal(saved.character.bank, older.character.bank);
  assert.deepEqual(decodeLife(JSON.stringify(saved)), saved);
});

test('birth customization is independent of gender and character attributes', () => {
  const profile = { firstName: 'Nara', lastName: 'Vale', gender: 'nonbinary', country: 'Veyra', city: 'Bellmere',
    background: 'middle-income', birthYear: 2000, talent: null } as const;
  const { character: original, random } = createLife(12, profile);
  const updated = createLife(12, { ...profile, appearance: creationAppearance });
  assert.deepEqual(updated.character.appearance, creationAppearance);
  assert.equal(updated.character.gender, profile.gender);
  assert.deepEqual(updated.character.attributes, original.attributes);
  assert.equal(updated.random, random);
});

test('version 2 saves gain stable portraits and preserve existing contacts, friendships, and education data', () => {
  let life = createLife(4);
  while (life.character.age < 6) {
    if (life.pending) life = act(life, { type: 'choose', event: life.pending, choice: eventById.get(life.pending)!.choices![0]!.id });
    life = act(life, { type: 'age' });
  }
  life = act(life, { type: 'choose', event: 'first-classroom', choice: 'join' });
  const contact = currentClass(life).find(({ role }) => role === 'Classmate')!;
  Object.assign(contact.bond, { affection: 82, trust: 81, respect: 75, familiarity: 80, compatibility: 80, resentment: 0 });
  life = act(life, { type: 'befriend', person: contact.id });
  const { genetics: originalGenetics, ...historicalCharacter } = life.character;
  assert.ok(originalGenetics);
  const snapshot = JSON.stringify({ ...life, version: 2, illnesses: undefined, notices: undefined,
    character: { ...historicalCharacter, appearance: undefined },
    family: life.family.map((person) => ({ ...person, appearance: undefined, gender: undefined, genetics: undefined })),
    schoolContacts: life.schoolContacts.map((person) => ({ ...person, appearance: undefined, gender: undefined, genetics: undefined })),
  });
  const restored = decodeLife(snapshot);
  const oldAppearance = <T extends { id: string; name: string; role: string; genetics?: typeof originalGenetics }>({ genetics, ...person }: T) => {
    assert.ok(genetics);
    return { ...person, ...contactIdentity(life.seed, person.id, person.name, person.role) };
  };
  assert.deepEqual({ ...restored, social: undefined, world: undefined, wealth: undefined },
    { ...life, character: { ...historicalCharacter, appearance: generateAppearance(life.seed, 'player') },
      family: life.family.map(oldAppearance), schoolContacts: life.schoolContacts.map(oldAppearance),
      illnesses: [], notices: [], social: undefined, world: undefined, wealth: undefined });
  assert.equal(restored.schoolContacts.find(({ id }) => id === contact.id)?.friend, true);
  assert.ok(restored.schoolContacts.every((person) => genders.includes(person.gender)));
  const signatures = new Set(restored.schoolContacts.map((person) => portraitSrc(person.appearance, person.age, person.gender)));
  assert.equal(signatures.size, restored.schoolContacts.length);
  const invalid = { ...restored, character: { ...restored.character, appearance: { ...restored.character.appearance, skin: 20 } } };
  assert.throws(() => decodeLife(JSON.stringify(invalid)), /invalid character data/);
});

test('portrait cache separates gender frames and tinted lenses preserve the selected eyes', () => {
  const subject = { ...creationAppearance, hair: 'Bald', eyeColor: 'Amber' } as const;
  const man = portraitSrc(subject, 25, 'man');
  const woman = portraitSrc(subject, 25, 'woman');
  const neutral = portraitSrc(subject, 25, 'nonbinary');
  assert.equal(new Set([man, woman, neutral]).size, 3);
  assert.equal(portraitSrc(subject, 25, 'man'), man);
  const suited = { ...subject, hair: 'Bob', wear: { hat: 'lookout-hat', glasses: 'dusk-frames', outfit: 'harbor-suit' } } as const;
  assert.notEqual(portraitSrc(suited, 25, 'woman'), portraitSrc({ ...suited, eyeColor: 'Blue' }, 25, 'woman'));
  assert.notEqual(portraitSrc(suited, 25, 'woman'), portraitSrc(suited, 8, 'woman'));
});

test('the same layered portrait changes across life stages and hair colors stay visible in old age', () => {
  const ages = [0, 6, 14, 24, 55, 70];
  assert.deepEqual(ages.map(portraitAge), ['infant', 'child', 'teen', 'adult', 'mature', 'elder']);
  const portraits = ages.map((age) => portraitSrc(creationAppearance, age));
  assert.equal(new Set(portraits).size, ages.length);
  for (const portrait of portraits) {
    assert.match(portrait, /^data:image\/png;base64,/);
    const bytes = Buffer.from(portrait.split(',')[1]!, 'base64');
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), portraitSize);
    assert.equal(bytes.readUInt32BE(20), portraitSize);
  }
  assert.notEqual(portraitSrc({ ...creationAppearance, hairColor: 'Honey' }, 70), portraits[5]);
  assert.equal(portraitSrc({ ...creationAppearance }, 70), portraits[5]);
  for (const [field, { values }] of Object.entries(appearanceOptions)) {
    const legacy = field === 'hair' ? values.filter((value) => !(adultMalePackStyles as readonly string[]).includes(value)) : values;
    const variants = legacy.map((value) => portraitSrc({ ...creationAppearance, [field]: value }, 24));
    assert.equal(new Set(variants).size, legacy.length, `${field} procedural options look distinct`);
  }
});

test('female pack procedural styles have independent silhouettes with color removed', () => {
  function silhouette(hair: Appearance['hair']) {
    const canvas = pixelCanvas(80, 0);
    const surface = portraitSurface({ ...canvas, polygon: (points) => canvas.polygon(points, 0xffffff) }, (point) => point);
    const palette = [0x752435, 0xb44949, 0xec7e64] as const;
    drawHairBehind(hair, surface, palette, false, false);
    drawFringe(hair, surface, palette, false, false, 0);
    return canvas.png();
  }
  const styles = [
    'Short Wolf Cut', 'Wavy Hair', 'Braided Shaggy Bob', 'Braided Hair', 'Butterfly Bob', 'Bob',
    'Two-Tone Long Layers', 'Long Layers',
  ] as const;
  assert.equal(new Set(styles.map(silhouette)).size, styles.length);
});

test('the male pack intentionally shares six procedural fallback styles', () => {
  const aliases = {
    'French Crop': 'Crop', 'Two Block': 'Tousled', 'Taper Fade': 'Side Part',
    Curtains: 'Middle Part', 'Low Fade': 'Sweep', Mullet: 'Wavy Hair',
  } as const satisfies Record<typeof adultMalePackStyles[number], Appearance['hair']>;
  for (const hair of adultMalePackStyles) {
    for (const age of [8, 14, 24, 70]) {
      assert.equal(portraitSrc({ ...creationAppearance, hair }, age, 'man'),
        portraitSrc({ ...creationAppearance, hair: aliases[hair] }, age, 'man'), `${hair} at age ${age}`);
    }
  }
});
