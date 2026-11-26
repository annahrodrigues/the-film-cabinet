import { useRef, useState } from 'react';
import KeyForm from '../components/KeyForm';
import Icon from '../components/Icon';
import { ThemeSwitch } from '../components/Panels';
import { collect, matchAll, readFiles } from '../lib/letterboxd';
import { exportData, useStore } from '../lib/store';
import { downloadFile, todayISO } from '../lib/utils';

export default function Settings() {
  const store = useStore();
  const backupInput = useRef(null);
  const lbInput = useRef(null);
  const [backupMsg, setBackupMsg] = useState(null);
  const [pending, setPending] = useState(null);
  const [lb, setLb] = useState(null);

  const doExport = () => {
    downloadFile(`the-film-cabinet-backup-${todayISO()}.json`, exportData(store));
    setBackupMsg({ ok: true, msg: 'Backup downloaded.' });
  };

  const pickBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.films || !Array.isArray(data.diary)) throw new Error('This file doesn’t look like a The Film Cabinet backup.');
      setPending(data);
      setBackupMsg(null);
    } catch (err) {
      setBackupMsg({ ok: false, msg: err.message });
    }
  };

  const applyBackup = (mode) => {
    if (mode === 'replace' && !window.confirm('Replace everything stored now with this backup?')) return;
    store.importBackup(pending, mode);
    setBackupMsg({ ok: true, msg: `Backup restored (${Object.keys(pending.films).length} films, ${pending.diary.length} entries).` });
    setPending(null);
  };

  const importLetterboxd = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    try {
      setLb({ phase: 'reading' });
      const parsed = await readFiles(files);
      if (!parsed.length) throw new Error('No Letterboxd CSV recognized. Upload the exported .zip or the diary/ratings/watched/watchlist.csv files.');
      const items = collect(parsed);
      setLb({ phase: 'matching', done: 0, total: items.length });
      const { matched, failed } = await matchAll(items, (done, total) => setLb({ phase: 'matching', done, total }));
      store.bulkImport(matched);
      setLb({ phase: 'done', matched: matched.length, failed });
    } catch (err) {
      setLb({ phase: 'error', msg: err.message });
    }
  };

  return (
    <div className="settings">
      <header className="page-head">
        <p className="kicker">Projection booth</p>
        <h1 className="page-title">Settings</h1>
      </header>

      <section className="panel settings-panel">
        <h2 className="panel-title">Appearance</h2>
        <p>Follow your system, or keep the cabinet light or dark. A manual choice is remembered in this browser.</p>
        <ThemeSwitch />
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">TMDB key</h2>
        <p>
          It’s what brings in posters, synopses and recommendations. Get one for free at{' '}
          <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
            themoviedb.org/settings/api
          </a>
          .
        </p>
        <KeyForm />
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">Backup</h2>
        <p>
          Your cabinet is saved only in this browser. Download a backup now and then — and use it to move your data to another
          computer or phone.
        </p>
        <div className="btn-row">
          <button className="btn" onClick={doExport}>
            <Icon name="download" size={16} /> Download backup (.json)
          </button>
          <button className="btn" onClick={() => backupInput.current?.click()}>
            <Icon name="upload" size={16} /> Restore backup
          </button>
          <input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={pickBackup} />
        </div>
        {pending && (
          <div className="confirm-box">
            <p>
              Backup with <strong>{Object.keys(pending.films).length}</strong> films and <strong>{pending.diary.length}</strong> entries.
              How should it be restored?
            </p>
            <div className="btn-row">
              <button className="btn primary" onClick={() => applyBackup('merge')}>
                Merge with current
              </button>
              <button className="btn danger" onClick={() => applyBackup('replace')}>
                Replace everything
              </button>
              <button className="btn ghost" onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {backupMsg && <p className={`status ${backupMsg.ok ? 'good' : 'bad'}`}>{backupMsg.msg}</p>}
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">Import from Letterboxd</h2>
        <p>
          On Letterboxd, go to <em>Settings → Data → Export your data</em> and upload the downloaded <strong>.zip</strong> here (or the .csv
          files). Diary, ratings, reviews, likes (they become favorites) and watchlist come along. Nothing gets deleted.
        </p>
        <div className="btn-row">
          <button className="btn" onClick={() => lbInput.current?.click()} disabled={!store.settings.tmdbKey || lb?.phase === 'matching' || lb?.phase === 'reading'}>
            <Icon name="upload" size={16} /> Choose Letterboxd file
          </button>
          <input ref={lbInput} type="file" accept=".zip,.csv" multiple hidden onChange={importLetterboxd} />
        </div>
        {!store.settings.tmdbKey && <p className="meta">Set up the TMDB key first — it’s used to identify each film.</p>}
        {lb?.phase === 'reading' && <p className="status">Reading files…</p>}
        {lb?.phase === 'matching' && (
          <div className="status">
            Matching films on TMDB: {lb.done} of {lb.total}
            <span className="progress-bar">
              <span style={{ width: `${lb.total ? (lb.done / lb.total) * 100 : 0}%` }} />
            </span>
          </div>
        )}
        {lb?.phase === 'error' && <p className="status bad">{lb.msg}</p>}
        {lb?.phase === 'done' && (
          <div className="status good">
            {lb.matched} films imported.
            {lb.failed.length > 0 && (
              <details>
                <summary>{lb.failed.length} couldn’t be found</summary>
                <ul className="failed-list">
                  {lb.failed.map((f) => (
                    <li key={`${f.name}|${f.year}`}>
                      {f.name} ({f.year})
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>

      <section className="panel settings-panel danger-zone">
        <h2 className="panel-title">Danger zone</h2>
        <p>Deletes all films, lists and the diary from this browser. The TMDB key is kept.</p>
        <button
          className="btn danger"
          onClick={() => window.confirm('Empty the WHOLE cabinet? This can’t be undone (except from a backup).') && store.resetAll()}
        >
          <Icon name="trash" size={16} /> Empty the cabinet
        </button>
      </section>
    </div>
  );
}
