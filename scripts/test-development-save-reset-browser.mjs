import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { createLife } from '../src/engine/create.ts';
import { summarize } from '../src/database/repository.ts';
import { saveSlot, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const stale = await context.newPage();
  const reset = await context.newPage();
  const errors = [];
  reset.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => reset.getByRole('button', { name, exact: true });
  const message = (value) => reset.getByText(value, { exact: true }).waitFor();
  const count = reset.getByTestId('save-count');
  const confirmation = reset.getByRole('textbox', { name: 'Confirmation phrase' });
  const main = new URL(url);
  const target = new URL('dev-save-reset.html', main);
  await stale.goto(main.href);
  await stale.getByRole('button', { name: 'New Life', exact: true }).waitFor();
  const living = createLife(167);
  const completed = createLife(18);
  assert.ok(Object.keys(living.social.npcs ?? {}).length > 0 || living.family.length > 0);
  assert.ok(living.character.genetics);
  completed.character.causeOfDeath = 'Fixture death';
  const rows = [['a-lived', living], ['b-completed', completed]].map(([id, life], revision) => ({
    ...summarize({ id, life, revision, updatedAt: 1_000 + revision }),
    payload: JSON.stringify(life),
  }));
  for (const entry of rows) await stale.evaluate(saveSlot, { id: entry.id, entry });

  const preference = async (page, write) => page.evaluate((set) => new Promise((resolve, reject) => {
    const open = indexedDB.open('mortal-web', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('settings', set ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('settings');
      const operation = set ? store.put(true, 'haptics') : store.get('haptics');
      transaction.oncomplete = () => { db.close(); resolve(operation.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  }), write);
  await preference(stale, true);
  await reset.goto(target.href);
  await reset.getByText(main.origin, { exact: true }).waitFor();
  await count.filter({ hasText: /^2$/ }).waitFor();
  await reset.getByRole('status').waitFor({ state: 'hidden' });
  const [download] = await Promise.all([reset.waitForEvent('download'), button('Download backup').click()]);
  const content = await readFile(await download.path());
  const backup = JSON.parse(content);
  assert.equal(backup.origin, main.origin);
  assert.deepEqual(backup.records, rows);
  const chooseBackup = (buffer) => reset.getByLabel('Verify backup file').setInputFiles({
    name: 'mortal-development-lives.json', mimeType: 'application/json', buffer,
  });
  const verify = async () => {
    await chooseBackup(content);
    await message('Backup verified: 2 saved lives.');
  };
  await chooseBackup(Buffer.from(JSON.stringify({ ...backup, origin: 'http://localhost:1' })));
  await reset.getByRole('alert').waitFor();
  assert.match(await reset.getByRole('alert').textContent(), /exact origin/);
  await verify();
  assert.ok(await button('Reset saved lives').isDisabled());
  await button('Cancel').click();
  await message('Cancelled. Saved lives were untouched.');
  assert.deepEqual(await stale.evaluate(saveSlot, { id: rows[0].id }), rows[0]);

  await verify();
  await stale.evaluate(saveSlot, { id: rows[0].id, entry: { ...rows[0], revision: 15 } });
  await confirmation.fill('RESET ALL LIVES');
  await button('Reset saved lives').click();
  await reset.getByRole('alert').waitFor();
  assert.match(await reset.getByRole('alert').textContent(), /changed in another tab/);
  assert.equal((await stale.evaluate(saveSlot, { id: rows[0].id })).revision, 15);
  await stale.evaluate(saveSlot, { id: rows[0].id, entry: rows[0] });

  await verify();
  await reset.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function once(value, key) {
      if (this.name === 'settings' && key === 'mortal:save-generation') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Forced failure after clear', 'AbortError');
      }
      return put.call(this, value, key);
    };
  });
  await confirmation.fill('RESET ALL LIVES');
  await button('Reset saved lives').click();
  await reset.getByRole('alert').waitFor();
  assert.match(await reset.getByRole('alert').textContent(), /Forced failure after clear/);
  for (const { id } of rows) assert.ok(await stale.evaluate(saveSlot, { id }));

  await verify();
  await confirmation.fill('RESET ALL LIVES');
  await button('Reset saved lives').click();
  await message('Reset complete. Verified 0 saved lives.');
  assert.equal(await count.textContent(), '0');
  for (const { id } of rows) assert.equal(await stale.evaluate(saveSlot, { id }), undefined);
  assert.equal(await preference(reset, false), true);
  await stale.getByRole('button', { name: 'New Life', exact: true }).click();
  await stale.getByRole('button', { name: 'Start Random Life', exact: true }).click();
  await stale.getByText('Saved lives were reset or restored. Reload this tab before writing.', { exact: true }).waitFor();

  await reset.getByRole('link', { name: 'Open Mortal main menu' }).click();
  await reset.getByRole('button', { name: 'Saved Lives', exact: true }).click();
  await reset.getByRole('heading', { name: 'Saved Lives', exact: true }).waitFor();
  assert.equal(await reset.getByText(rows[0].name, { exact: true }).count(), 0);
  await reset.goto(target.href);
  await count.filter({ hasText: /^0$/ }).waitFor();
  await verify();
  await confirmation.fill('RESTORE SAVED LIVES');
  await button('Restore saved lives').click();
  await message('Restored and verified 2 saved lives.');
  for (const row of rows) assert.deepEqual(await stale.evaluate(saveSlot, { id: row.id }), row);
  assert.equal(await preference(reset, false), true);
  assert.deepEqual(errors, []);
  console.log('Development save reset passed: origin guard, living/completed backup, cancellation, stale write, transaction rollback, reload, zero count, settings, and exact restore.');
} finally {
  await browser.close();
}
