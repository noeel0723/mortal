# Development save reset

Phase 13 targets the IndexedDB `lives` store in `mortal-web` version 1 at one loopback Vite development origin. The development page is outside the production build. Browser storage belongs to an exact origin, including hostname and port. For example, `http://127.0.0.1:5173` and `http://localhost:5173` use separate databases.

## Owner procedure

1. In the browser profile used for development, open Mortal at the usual development address. Verify the expected lives are listed. Close other Mortal tabs for that origin, especially tabs running an older build.
2. Open `/dev-save-reset.html` at that exact Vite origin. Verify the **Browser origin**, database, and displayed life count.
3. Select **Download backup**, then select the downloaded JSON under **Verify backup file**. Check that the verified count matches the intended lives.
4. Type `RESET ALL LIVES` and select **Reset saved lives**. Wait for **Reset complete. Verified 0 saved lives.**
5. Open the main menu from the utility and verify **Saved Lives** is empty. Keep the backup for recovery and leave the menu ready for fresh-world checks.

If the backup differs from storage or a save changes in another tab, refresh the count, export again, and verify the new file. **Cancel** clears the pending confirmation.

## Backup and restore

The versioned backup records the exact origin and keeps raw payload bytes, slot IDs, timestamps, revisions, and summaries. Verification decodes payloads with Mortal’s existing codec, checks IDs and duplicates, and compares the downloaded file with the stored records. To restore into an empty list on the same origin, select the backup, type `RESTORE SAVED LIVES`, and select **Restore saved lives**. The operation verifies the resulting rows before committing. Existing individual portable life import and export remain available through the game.

Reset compares the verified snapshot with current storage within one IndexedDB transaction. It clears the `lives` rows and checks the store is empty before committing. Restore uses the same transaction boundary. Both record an internal write-generation marker in `settings` so an already open tab must reload before writing again. User preferences and other settings values, service worker caches, IndexedDB schema, and native SQLite are preserved. A failed transaction rolls back.

The browser regression passed on a disposable Vite origin with one living and one completed life. It verified origin matching, exact payload recovery, cancellation, concurrent-save rejection, transaction rollback, stale-tab write rejection, zero saved lives after reload, and retained settings. The owner’s real browser storage has not been reset.

```powershell
$env:MORTAL_WEB_URL = 'http://127.0.0.1:5173/'
npm run test:web:save-reset
```
