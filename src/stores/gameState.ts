import { create } from 'zustand';
import { summarize } from '../database/repository.ts';
import { exportPortableLife, importPortableLife } from '../database/portableSave.ts';
import type { createRepository, SaveSummary, Slot } from '../database/repository.ts';
import { createLife } from '../engine/create.ts';
import { cloneLegacy, createDescendantLife, ensureLegacy } from '../engine/legacy.ts';
import { characterName } from '../engine/personNames.ts';
import { advance } from '../engine/simulation.ts';
import type { Action, Gender, ProfileInput } from '../engine/types.ts';
import type { CountryId } from '../data/geography.ts';

type Store = {
  slot: Slot | null;
  saves: SaveSummary[];
  ready: boolean;
  busy: boolean;
  problem: string | null;
  notice: string | null;
  haptics: boolean;
  sound: boolean;
  mature: boolean;
  initialize: () => Promise<boolean>;
  start: (profile?: ProfileInput) => Promise<boolean>;
  continueAsHeir: (heirId: string) => Promise<string | null>;
  open: (id: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  dispatch: (action: Action) => Promise<boolean>;
  save: () => Promise<boolean>;
  importSave: (read: () => Promise<string | null>) => Promise<boolean>;
  exportSave: (id: string, write: (text: string, filename: string) => Promise<void> | void) => Promise<boolean>;
  toggleHaptics: () => Promise<boolean>;
  toggleSound: () => Promise<boolean>;
  toggleMature: () => Promise<boolean>;
  clearMessage: () => void;
};

type AppearancePolicy = {
  actionIssue: (life: Slot['life'], action: Action) => string | undefined;
  profileIssue: (profile: ProfileInput) => string | undefined;
  newLifeGenders?: readonly [Gender, ...Gender[]];
  randomCountries?: readonly CountryId[];
};

export function createGameStore(openSaves: () => Promise<ReturnType<typeof createRepository>>, now = Date.now, policy?: AppearancePolicy) {
  return create<Store>((set, get) => {
    let lastAgeCommit = -Infinity;
    function activate(slot: Slot | null) {
      lastAgeCommit = -Infinity;
      set({ slot });
    }
    function applySaved(slot: Slot, notice: string | null = null) {
      set((state) => ({ slot, notice, saves: [summarize(slot), ...state.saves.filter((item) => item.id !== slot.id)] }));
    }
    async function work(run: () => Promise<void>) {
      if (get().busy) return false;
      set({ busy: true, problem: null, notice: null });
      try {
        await run();
        return true;
      } catch (error) {
        set({ problem: error instanceof Error ? error.message : 'Something went wrong. Try again.' });
        return false;
      } finally {
        set({ busy: false });
      }
    }
    return {
      slot: null,
      saves: [],
      ready: false,
      busy: false,
      problem: null,
      notice: null,
      haptics: true,
      sound: true,
      mature: true,
      clearMessage: () => set({ problem: null, notice: null }),
      initialize: () => work(async () => {
        const repository = await openSaves();
        const [saves, haptics, sound, mature] = await Promise.all([
          repository.list(),
          repository.haptics(),
          repository.sound ? repository.sound() : Promise.resolve(true),
          repository.mature ? repository.mature() : Promise.resolve(true),
        ]);
        set({ saves, haptics, sound, mature, ready: true });
      }),
      start: (profile) => work(async () => {
        const newLifeGenders = policy?.newLifeGenders;
        if (profile && newLifeGenders && !newLifeGenders.includes(profile.gender)) {
          throw new Error('Choose an available gender for your new life.');
        }
        const issue = profile && policy?.profileIssue(profile);
        if (issue) throw new Error(issue);
        const seed = Math.floor(Math.random() * 0x100000000);
        const life = createLife(seed, profile, newLifeGenders, policy?.randomCountries);
        const repository = await openSaves();
        const slot = await repository.insert(`${now().toString(36)}-${seed.toString(36)}`, life);
        lastAgeCommit = -Infinity;
        applySaved(slot);
      }),
      continueAsHeir: async (heirId) => {
        let nextSlotId: string | null = null;
        const ok = await work(async () => {
          const { slot } = get();
          if (!slot) throw new Error('Open a completed life before continuing as an heir.');
          const seed = Math.floor(Math.random() * 0x100000000);
          const descendant = createDescendantLife(slot.life, heirId, seed);
          const repository = await openSaves();
          const newId = `legacy-${now().toString(36)}-${seed.toString(36)}`;
          const nextSlot = await repository.insert(newId, descendant);
          const parentCopy = {
            ...slot.life,
            legacy: {
              ...cloneLegacy(ensureLegacy({ ...slot.life })),
              continuedTo: {
                heirId,
                heirName: characterName(descendant.character),
                slotId: nextSlot.id,
                year: slot.life.year,
              },
            },
          };
          const updatedParent = await repository.save(slot, parentCopy);
          lastAgeCommit = -Infinity;
          nextSlotId = nextSlot.id;
          set((state) => ({
            slot: nextSlot,
            notice: null,
            saves: [
              summarize(nextSlot),
              summarize(updatedParent),
              ...state.saves.filter((item) => item.id !== nextSlot.id && item.id !== updatedParent.id),
            ],
          }));
        });
        return ok ? nextSlotId : null;
      },
      open: (id) => work(async () => {
        const repository = await openSaves();
        activate(await repository.load(id));
      }),
      remove: (id) => work(async () => {
        const repository = await openSaves();
        await repository.remove(id);
        if (get().slot?.id === id) activate(null);
        set({ saves: get().saves.filter((item) => item.id !== id), notice: 'Saved life deleted.' });
      }),
      dispatch: (action) => {
        const { slot } = get();
        if (!slot || (action.type === 'age' && now() - lastAgeCommit < 350)) return Promise.resolve(false);
        return work(async () => {
          const result = advance(slot.life, action, policy?.actionIssue);
          if (!result.life) throw new Error(result.error);
            if (result.life === slot.life) {
              set({ notice: 'No additional change this year.' });
              return;
            }
          const repository = await openSaves();
          const saved = await repository.save(slot, result.life);
          if (action.type === 'age') lastAgeCommit = now();
          applySaved(saved);
        });
      },
      save: () => work(async () => {
        const { slot } = get();
        if (!slot) throw new Error('Open a life before saving.');
        const repository = await openSaves();
        const saved = await repository.save(slot, slot.life);
        applySaved(saved, 'Life saved on this device.');
      }),
      importSave: (read) => work(async () => {
        const text = await read();
        if (text === null) return;
        const life = importPortableLife(text);
        const repository = await openSaves();
        const nonce = Math.floor(Math.random() * 0x100000000).toString(36);
        const imported = await repository.insert(`import-${now().toString(36)}-${nonce}`, life);
        set((state) => ({ saves: [summarize(imported), ...state.saves], notice: 'Life imported into a new slot.' }));
      }),
      exportSave: (id, write) => work(async () => {
        const repository = await openSaves();
        const slot = await repository.load(id);
        await write(exportPortableLife(slot.life), `mortal-${slot.id}.json`);
      }),
      toggleHaptics: () => work(async () => {
        const enabled = !get().haptics;
        const repository = await openSaves();
        await repository.setHaptics(enabled);
        set({ haptics: enabled });
      }),
      toggleSound: () => work(async () => {
        const enabled = !get().sound;
        const repository = await openSaves();
        if (repository.setSound) await repository.setSound(enabled);
        set({ sound: enabled });
      }),
      toggleMature: () => work(async () => {
        const enabled = !get().mature;
        const repository = await openSaves();
        if (repository.setMature) await repository.setMature(enabled);
        set({ mature: enabled });
      }),
    };
  });
}
