import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browserDatabaseName, browserDatabaseVersion, openBrowserDatabase } from './browserDatabase.ts';
import { commitDevelopmentSaveChange, developmentOrigin, exportDevelopmentBackup, resetPhrase, restorePhrase,
  savedLifeCount, verifyDevelopmentBackup } from './devSaveReset.ts';
import './devSaveResetPage.css';

const origin = developmentOrigin();
type Verified = Awaited<ReturnType<typeof verifyDevelopmentBackup>>;

function ResetPage() {
  const [database, setDatabase] = useState<IDBDatabase>();
  const [count, setCount] = useState<number>();
  const [verified, setVerified] = useState<Verified>();
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fileVersion, setFileVersion] = useState(0);

  useEffect(() => {
    if (!origin) return;
    void openBrowserDatabase().then(async (opened) => {
      opened.onversionchange = () => {
        opened.close();
        setDatabase(undefined);
        setError('The save database version changed. Reload this page.');
      };
      setCount(await savedLifeCount(opened));
      setDatabase(opened);
    }).catch((problem: unknown) => setError(String(problem)));
  }, []);

  async function work(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await run();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setBusy(false);
    }
  }

  function clearVerification() {
    setConfirmation('');
    setVerified(undefined);
    setFileVersion((previous) => previous + 1);
  }

  const mode = verified && verified.snapshot.records.length === 0 && verified.backup.records.length > 0 ? 'restore' : 'reset';
  const phrase = mode === 'reset' ? resetPhrase : restorePhrase;
  return <main>
    <h1>Development Save Reset</h1>
    {origin ? <>
      <dl>
        <dt>Browser origin</dt><dd><code>{origin}</code></dd>
        <dt>Database</dt><dd><code>{browserDatabaseName}</code>, version {browserDatabaseVersion}</dd>
        <dt>Object store</dt><dd><code>lives</code></dd>
        <dt>Saved lives</dt><dd data-testid="save-count">{count ?? 'Checking…'}</dd>
      </dl>
      <p>Save the backup file, then select that file to verify it. Restore is available when Saved Lives is empty.</p>
      <div className="actions">
        <button disabled={!database || busy} onClick={() => database && void work(async () => {
          const json = await exportDevelopmentBackup(database);
          const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
          const link = document.createElement('a');
          link.href = url;
          link.download = `mortal-development-lives-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setNotice('Backup downloaded. Select the saved file to verify it.');
        })}>Download backup</button>
        <button disabled={!database || busy} onClick={() => database && void work(async () => {
          clearVerification();
          setCount(await savedLifeCount(database));
        })}>Refresh count</button>
      </div>
      <label>Verify backup file<input key={fileVersion} type="file" accept="application/json,.json" disabled={!database || busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          setConfirmation('');
          setVerified(undefined);
          if (file && database) void work(async () => {
            const backup = await verifyDevelopmentBackup(database, await file.text());
            setCount(backup.snapshot.records.length);
            setVerified(backup);
            setNotice(`Backup verified: ${backup.backup.records.length} saved lives.`);
          });
        }} /></label>
      {verified && <section aria-label="Confirm save change">
        <p>{mode === 'reset' ? 'This clears every saved life at the origin shown above.' : 'This restores the verified records at the origin shown above.'}</p>
        <label>Type <code>{phrase}</code><input aria-label="Confirmation phrase" autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
        <div className="actions">
          <button className="confirm" disabled={!database || busy || confirmation !== phrase}
            onClick={() => database && void work(async () => {
              try {
                const result = await commitDevelopmentSaveChange(database, verified, mode, confirmation);
                setCount(result);
                setNotice(mode === 'reset' ? 'Reset complete. Verified 0 saved lives.' : `Restored and verified ${result} saved lives.`);
              } finally {
                clearVerification();
              }
            })}>{mode === 'reset' ? 'Reset saved lives' : 'Restore saved lives'}</button>
          <button disabled={busy} onClick={() => { clearVerification(); setNotice('Cancelled. Saved lives were untouched.'); }}>Cancel</button>
        </div>
      </section>}
    </> : <p>Open this tool on a loopback Vite development origin.</p>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    <p><a href="./">Open Mortal main menu</a></p>
  </main>;
}

createRoot(document.getElementById('root')!).render(<ResetPage />);
