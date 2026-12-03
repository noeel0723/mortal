import type { SaveSummary } from '../src/database/repository.ts';

export const browserDatabaseName = 'mortal-web';
export const browserDatabaseVersion = 1;
export const saveGenerationKey = 'mortal:save-generation';
export type SaveRecord = SaveSummary & { payload: string };
type Table = 'lives' | 'settings';

export function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
}

export function openBrowserDatabase() {
  if (!window.indexedDB) throw new Error('This browser doesn’t support Mortal’s local saves.');
  const opening = indexedDB.open(browserDatabaseName, browserDatabaseVersion);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore('lives', { keyPath: 'id' });
    opening.result.createObjectStore('settings');
  };
  return request(opening);
}

export async function browserTransaction<T>(database: IDBDatabase, tables: Table | Table[], mode: IDBTransactionMode,
  run: (transaction: IDBTransaction) => Promise<T>) {
  const change = database.transaction(tables, mode);
  const completion = new Promise<void>((resolve, reject) => {
    change.oncomplete = () => resolve();
    change.onabort = () => reject(change.error ?? new Error('Mortal couldn’t complete the save.'));
  });
  try {
    const [result] = await Promise.all([run(change), completion]);
    return result;
  } catch (error) {
    try {
      change.abort();
    } catch {
      // A failed IndexedDB request can already have aborted the transaction.
    }
    await completion.catch(() => undefined);
    throw error;
  }
}

export async function readSaveGeneration(transaction: IDBTransaction): Promise<string | undefined> {
  return request(transaction.objectStore('settings').get(saveGenerationKey));
}
