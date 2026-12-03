import { decodeLife } from '../src/database/codec.ts';
import { browserDatabaseName, browserDatabaseVersion, browserTransaction, readSaveGeneration, request, saveGenerationKey } from './browserDatabase.ts';
import type { SaveRecord } from './browserDatabase.ts';

const backupFormat = 'mortal-web-development-lives';
export const resetPhrase = 'RESET ALL LIVES';
export const restorePhrase = 'RESTORE SAVED LIVES';
type Backup = {
  format: typeof backupFormat;
  version: 1;
  origin: string;
  database: typeof browserDatabaseName;
  databaseVersion: number;
  store: 'lives';
  records: SaveRecord[];
};
type Snapshot = { records: SaveRecord[]; generation?: string };
type VerifiedBackup = { backup: Backup; snapshot: Snapshot };

export function developmentOrigin() {
  return import.meta.env.DEV && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) ? location.origin : undefined;
}

function requireOrigin() {
  const origin = developmentOrigin();
  if (!origin) throw new Error('This utility requires a loopback Vite development origin.');
  return origin;
}

function validateRecords(records: SaveRecord[]) {
  const ids = new Set<string>();
  for (const row of records) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id) ||
        typeof row.name !== 'string' || typeof row.city !== 'string' ||
        ![row.age, row.year, row.revision, row.updatedAt].every(Number.isSafeInteger) ||
        row.revision < 0 || row.updatedAt < 0 || ![0, 1, false, true].includes(row.completed) || typeof row.payload !== 'string') {
      throw new Error('The backup contains an invalid or duplicate saved-life record.');
    }
    decodeLife(row.payload);
    ids.add(row.id);
  }
}

const sameRecords = (left: SaveRecord[], right: SaveRecord[]) => JSON.stringify(left) === JSON.stringify(right);

function parseBackup(content: string, origin: string) {
  const backup: Partial<Backup> | null = JSON.parse(content);
  if (!backup || backup.format !== backupFormat || backup.version !== 1 || backup.origin !== origin ||
    backup.database !== browserDatabaseName || backup.databaseVersion !== browserDatabaseVersion ||
    backup.store !== 'lives' || !Array.isArray(backup.records)) {
    throw new Error('Use a version 1 Mortal development backup exported from this exact origin.');
  }
  validateRecords(backup.records);
  return backup as Backup;
}

async function readSnapshot(transaction: IDBTransaction): Promise<Snapshot> {
  const [records, generation] = await Promise.all([
    request<SaveRecord[]>(transaction.objectStore('lives').getAll()),
    readSaveGeneration(transaction),
  ]);
  return { records, generation };
}

export function savedLifeCount(database: IDBDatabase) {
  requireOrigin();
  return browserTransaction(database, 'lives', 'readonly', (transaction) => request(transaction.objectStore('lives').count()));
}

export async function exportDevelopmentBackup(database: IDBDatabase) {
  const origin = requireOrigin();
  const { records } = await browserTransaction(database, ['lives', 'settings'], 'readonly', readSnapshot);
  validateRecords(records);
  const backup: Backup = { format: backupFormat, version: 1, origin, database: browserDatabaseName,
    databaseVersion: browserDatabaseVersion, store: 'lives', records };
  return JSON.stringify(backup);
}

export async function verifyDevelopmentBackup(database: IDBDatabase, content: string): Promise<VerifiedBackup> {
  const backup = parseBackup(content, requireOrigin());
  const snapshot = await browserTransaction(database, ['lives', 'settings'], 'readonly', readSnapshot);
  if (snapshot.records.length && !sameRecords(snapshot.records, backup.records)) {
    throw new Error('The backup does not match current saved lives. Download a fresh backup before resetting.');
  }
  return { backup, snapshot };
}

export function commitDevelopmentSaveChange(database: IDBDatabase, verified: VerifiedBackup, mode: 'reset' | 'restore', confirmation: string) {
  if (verified.backup.origin !== requireOrigin() || confirmation !== (mode === 'reset' ? resetPhrase : restorePhrase)) {
    throw new Error('Enter the confirmation phrase for this origin.');
  }
  return browserTransaction(database, ['lives', 'settings'], 'readwrite', async (transaction) => {
    const snapshot = await readSnapshot(transaction);
    if (snapshot.generation !== verified.snapshot.generation || !sameRecords(snapshot.records, verified.snapshot.records)) {
      throw new Error('Saved lives changed in another tab. Refresh the count and verify a fresh backup.');
    }
    const lives = transaction.objectStore('lives');
    const { records } = verified.backup;
    if (mode === 'reset') {
      if (!sameRecords(snapshot.records, records)) throw new Error('The verified backup does not match this reset.');
      await request(lives.clear());
    } else {
      if (snapshot.records.length) throw new Error('Restore requires an empty Saved Lives list.');
      for (const row of records) {
        await request(lives.add(row));
      }
    }
    const expected = mode === 'reset' ? [] : records;
    const stored = await request<SaveRecord[]>(lives.getAll());
    if (!sameRecords(stored, expected)) throw new Error('Saved-life verification failed. No changes were committed.');
    // Keep user preferences and fence any writer opened before this transaction.
    await request(transaction.objectStore('settings').put(crypto.randomUUID(), saveGenerationKey));
    return stored.length;
  });
}
