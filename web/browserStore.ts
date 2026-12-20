import { decodeLife } from '../src/database/codec.ts';
import { summarize } from '../src/database/repository.ts';
import type { createRepository, Slot } from '../src/database/repository.ts';
import { characterName } from '../src/engine/personNames.ts';
import { evaluateLifeRibbon } from '../src/engine/ribbons.ts';
import type { RibbonAward } from '../src/engine/ribbons.ts';
import { estate } from '../src/engine/wealth.ts';
import type { Life } from '../src/engine/types.ts';
import { activeGender, validAppearance } from '../src/engine/appearance.ts';
import { genders } from '../src/data/veyra.ts';
import { realCountryIds } from '../src/data/geography.ts';
import { createGameStore } from '../src/stores/gameState.ts';
import { playSfx, setAudioMuted, sfxForAction } from './audio.ts';
import { webAppearanceCatalog, webNewLifeGenders } from './appearanceCatalog.ts';
import { browserTransaction, openBrowserDatabase, readSaveGeneration, request } from './browserDatabase.ts';
import type { SaveRecord } from './browserDatabase.ts';
import { normalizeSaveCharacterGenders } from './saveCharacterGenders.ts';

type SavedPortrait = Pick<Life['character'], 'age' | 'gender' | 'appearance'> & { generation?: number; familyName?: string };

export type CemeteryRecord = {
  id: string;
  name: string;
  birthYear: number;
  deathYear: number;
  age: number;
  city: string;
  country: string;
  causeOfDeath: string;
  netWorth: number;
  generation: number;
  ribbon: RibbonAward;
  updatedAt: number;
  portrait?: SavedPortrait;
};

function readPortrait(payload: string): SavedPortrait | undefined {
  try {
    const { character, seed, legacy } = JSON.parse(payload) as {
      character?: Partial<SavedPortrait>;
      seed?: number;
      legacy?: { generation?: number; familyName?: string };
    };
    if (character && typeof character.age === 'number' && Number.isInteger(character.age) && character.age >= 0 &&
      character.gender && genders.includes(character.gender) && validAppearance(character.appearance)) {
      return {
        age: character.age,
        gender: activeGender(seed ?? 0, 'self', character.gender),
        appearance: character.appearance,
        ...(typeof legacy?.generation === 'number' && legacy.generation > 1 ? { generation: legacy.generation } : {}),
        ...(typeof legacy?.familyName === 'string' && legacy.familyName ? { familyName: legacy.familyName } : {}),
      };
    }
  } catch {
    // The list can still show initials for an unreadable record.
  }
}

async function openRepository(): Promise<ReturnType<typeof createRepository> & {
  portraits: () => Promise<Map<string, SavedPortrait>>;
  cemetery: () => Promise<CemeteryRecord[]>;
}> {
  const database = await openBrowserDatabase();
  database.onversionchange = () => {
    database.close();
    repository = undefined;
  };

  const generation = await browserTransaction(database, 'settings', 'readonly', readSaveGeneration);

  function transaction<T>(table: 'lives' | 'settings', mode: IDBTransactionMode, run: (store: IDBObjectStore) => Promise<T>) {
    return browserTransaction(database, table, mode, (change) => run(change.objectStore(table)));
  }

  function writeLife<T>(run: (store: IDBObjectStore) => Promise<T>) {
    return browserTransaction(database, ['lives', 'settings'], 'readwrite', async (change) => {
      if (await readSaveGeneration(change) !== generation) {
        throw new Error('Saved lives were reset or restored. Reload this tab before writing.');
      }
      return run(change.objectStore('lives'));
    });
  }

  function record(slot: Slot): SaveRecord {
    return { ...summarize(slot), payload: JSON.stringify(slot.life) };
  }

  return {
    portraits: () => transaction('lives', 'readonly', async (store) => {
      const rows: SaveRecord[] = await request(store.getAll());
      const portraits = new Map<string, SavedPortrait>();
      for (const { id, payload } of rows) {
        const portrait = readPortrait(payload);
        if (portrait) portraits.set(id, portrait);
      }
      return portraits;
    }),
    cemetery: () => transaction('lives', 'readonly', async (store) => {
      const rows: SaveRecord[] = await request(store.getAll());
      const records: CemeteryRecord[] = [];
      for (const row of rows) {
        if (!row.completed) continue;
        try {
          const life = normalizeSaveCharacterGenders(decodeLife(row.payload));
          if (!life.character.causeOfDeath) continue;
          records.push({
            id: row.id,
            name: characterName(life.character),
            birthYear: life.character.birthYear,
            deathYear: life.year,
            age: life.character.age,
            city: life.character.city,
            country: life.character.country,
            causeOfDeath: life.character.causeOfDeath,
            netWorth: estate(life).total,
            generation: life.legacy?.generation ?? 1,
            ribbon: evaluateLifeRibbon(life),
            updatedAt: row.updatedAt,
            portrait: readPortrait(row.payload),
          });
        } catch {
          // Ignore unreadable legacy rows in the cemetery view.
        }
      }
      return records.sort((a, b) => b.updatedAt - a.updatedAt || b.deathYear - a.deathYear);
    }),
    list: () => transaction('lives', 'readonly', async (store) => {
      const rows: SaveRecord[] = await request(store.getAll());
      return rows.sort((a, b) => b.updatedAt - a.updatedAt || b.id.localeCompare(a.id))
        .map(({ id, name, city, age, year, completed, revision, updatedAt }) => ({
          id, name, city, age, year, completed, revision, updatedAt,
        }));
    }),
    load: (id) => transaction('lives', 'readonly', async (store) => {
      const row: SaveRecord | undefined = await request(store.get(id));
      if (!row) throw new Error('This saved life no longer exists.');
      return { id, life: normalizeSaveCharacterGenders(decodeLife(row.payload)), revision: row.revision, updatedAt: row.updatedAt };
    }),
    insert: (id, life) => writeLife(async (store) => {
      const slot = { id, life: normalizeSaveCharacterGenders(life), revision: 0, updatedAt: Date.now() };
      await request(store.add(record(slot)));
      return slot;
    }),
    save: (slot, life: Life) => writeLife(async (store) => {
      const previous: SaveRecord | undefined = await request(store.get(slot.id));
      if (!previous || previous.revision !== slot.revision) {
        throw new Error('This save changed in another tab. Reload the page to continue.');
      }
      const next = { ...slot, life, revision: slot.revision + 1, updatedAt: Date.now() };
      await request(store.put(record(next)));
      return next;
    }),
    remove: (id) => writeLife((store) => request(store.delete(id))),
    haptics: () => transaction('settings', 'readonly', async (store) => (await request(store.get('haptics'))) === true),
    setHaptics: (enabled) => transaction('settings', 'readwrite', async (store) => {
      await request(store.put(enabled, 'haptics'));
    }),
    sound: () => transaction('settings', 'readonly', async (store) => (await request(store.get('sound'))) !== false),
    setSound: (enabled) => transaction('settings', 'readwrite', async (store) => {
      await request(store.put(enabled, 'sound'));
    }),
    mature: () => transaction('settings', 'readonly', async (store) => (await request(store.get('mature'))) !== false),
    setMature: (enabled) => transaction('settings', 'readwrite', async (store) => {
      await request(store.put(enabled, 'mature'));
    }),
  };
}

let repository: Promise<Awaited<ReturnType<typeof openRepository>>> | undefined;

function browserRepository() {
  repository ??= openRepository().catch((error: unknown) => {
    repository = undefined;
    throw error;
  });
  return repository;
}

export async function readSavedPortraits() {
  return (await browserRepository()).portraits();
}

export async function readCemeteryRecords() {
  return (await browserRepository()).cemetery();
}

export const useGame = createGameStore(browserRepository, Date.now, {
  ...webAppearanceCatalog, newLifeGenders: webNewLifeGenders, randomCountries: realCountryIds,
});

// Sync minimalist Web Audio SFX mute state and trigger cues for gameplay actions.
useGame.subscribe((state, previous) => {
  if (state.sound !== previous.sound || (state.ready && !previous.ready)) {
    setAudioMuted(!state.sound);
  }
});

const rawDispatch = useGame.getState().dispatch;
useGame.setState({
  dispatch: async (action) => {
    const before = useGame.getState().slot?.life;
    const ok = await rawDispatch(action);
    if (ok && before) {
      const after = useGame.getState().slot?.life;
      if (after) {
        const cue = sfxForAction(action, before, after);
        if (cue) playSfx(cue);
      }
    }
    return ok;
  },
});
