import { useRef, useState } from 'react';
import KeyForm from '../components/KeyForm';
import Icon from '../components/Icon';
import { ThemeSwitch } from '../components/Panels';
import { LanguageSwitch, t, tn } from '../lib/i18n';
import { collect, matchAll, readFiles } from '../lib/letterboxd';
import { exportData, useStore } from '../lib/store';
import { downloadFile, todayISO } from '../lib/utils';
import { hasKey, serverKeyAvailable } from '../lib/tmdb';
import { useInstall } from '../lib/install';

export default function Settings() {
  const store = useStore();
  const install = useInstall();
  const backupInput = useRef(null);
  const lbInput = useRef(null);
  const [backupMsg, setBackupMsg] = useState(null);
  const [pending, setPending] = useState(null);
  const [lb, setLb] = useState(null);

  const doExport = () => {
    downloadFile(`the-film-cabinet-backup-${todayISO()}.json`, exportData(store));
    setBackupMsg({ ok: true, msg: t('Backup downloaded.') });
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
      setBackupMsg({ ok: false, msg: t(err.message) });
    }
  };

  const applyBackup = (mode) => {
    if (mode === 'replace' && !window.confirm(t('Replace everything stored now with this backup?'))) return;
    store.importBackup(pending, mode);
    setBackupMsg({ ok: true, msg: t('Backup restored ({films} films, {entries} entries).', { films: Object.keys(pending.films).length, entries: pending.diary.length }) });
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
        <p className="kicker">{t('Projection booth')}</p>
        <h1 className="page-title">{t('Settings')}</h1>
      </header>

      <section className="panel settings-panel" id="app">
        <h2 className="panel-title">{t('App')}</h2>
        {install.installed ? (
          <p>{t('Installed — you’re using the app.')}</p>
        ) : (
          <>
            <p>{t('Install The Film Cabinet on this device to open it like an app: full screen, from your home screen, and offline.')}</p>
            {install.canPrompt && (
              <div className="actions">
                <button type="button" className="btn primary" onClick={() => install.prompt()}>
                  {t('Install app')}
                </button>
              </div>
            )}
            {install.ios && <p className="meta">{t('On iPhone or iPad: open this site in Safari, tap Share, then “Add to Home Screen”.')}</p>}
            {!install.canPrompt && !install.ios && (
              <p className="meta">{t('In your browser’s menu, choose “Install app” or “Add to Home screen”.')}</p>
            )}
          </>
        )}
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">{t('Appearance')}</h2>
        <p>{t('Choose the language, and follow your system or keep the cabinet light or dark. Your choices are remembered in this browser.')}</p>
        <LanguageSwitch />
        <ThemeSwitch />
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">{t('TMDB key')}</h2>
        <p>
          {serverKeyAvailable()
            ? t('This site already has its own TMDB key, so you don’t need one. If you prefer, you can use a personal key from')
            : t('It’s what brings in posters, synopses and recommendations. Get one for free at')}{' '}
          <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
            themoviedb.org/settings/api
          </a>
          .
        </p>
        <KeyForm />
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">{t('Backup')}</h2>
        <p>
          {t('Keep a copy of your cabinet as a file. Download one now and then, even if you use an account.')}
        </p>
        <div className="btn-row">
          <button className="btn" onClick={doExport}>
            <Icon name="download" size={16} /> {t('Download backup (.json)')}
          </button>
          <button className="btn" onClick={() => backupInput.current?.click()}>
            <Icon name="upload" size={16} /> {t('Restore backup')}
          </button>
          <input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={pickBackup} />
        </div>
        {pending && (
          <div className="confirm-box">
            <p>
              {t('Backup with {films} films and {entries} entries. How should it be restored?', { films: Object.keys(pending.films).length, entries: pending.diary.length })}
            </p>
            <div className="btn-row">
              <button className="btn primary" onClick={() => applyBackup('merge')}>
                {t('Merge with current')}
              </button>
              <button className="btn danger" onClick={() => applyBackup('replace')}>
                {t('Replace everything')}
              </button>
              <button className="btn ghost" onClick={() => setPending(null)}>
                {t('Cancel')}
              </button>
            </div>
          </div>
        )}
        {backupMsg && <p className={`status ${backupMsg.ok ? 'good' : 'bad'}`}>{backupMsg.msg}</p>}
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">{t('Import from Letterboxd')}</h2>
        <p>
          {t('On Letterboxd, go to Settings → Data → Export your data and upload the downloaded .zip here (or the .csv files). Diary, ratings, reviews, likes (they become favorites) and watchlist come along. Nothing gets deleted.')}
        </p>
        <div className="btn-row">
          <button className="btn" onClick={() => lbInput.current?.click()} disabled={!hasKey() || lb?.phase === 'matching' || lb?.phase === 'reading'}>
            <Icon name="upload" size={16} /> {t('Choose Letterboxd file')}
          </button>
          <input ref={lbInput} type="file" accept=".zip,.csv" multiple hidden onChange={importLetterboxd} />
        </div>
        {!hasKey() && <p className="meta">{t('Set up the TMDB key first — it’s used to identify each film.')}</p>}
        {lb?.phase === 'reading' && <p className="status">{t('Reading files…')}</p>}
        {lb?.phase === 'matching' && (
          <div className="status">
            {t('Matching films on TMDB: {n} of {total}', { n: lb.done, total: lb.total })}
            <span className="progress-bar">
              <span style={{ width: `${lb.total ? (lb.done / lb.total) * 100 : 0}%` }} />
            </span>
          </div>
        )}
        {lb?.phase === 'error' && <p className="status bad">{t(lb.msg)}</p>}
        {lb?.phase === 'done' && (
          <div className="status good">
            {tn(lb.matched, '{n} film imported.', '{n} films imported.')}
            {lb.failed.length > 0 && (
              <details>
                <summary>{tn(lb.failed.length, '{n} couldn’t be found', '{n} couldn’t be found')}</summary>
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
        <h2 className="panel-title">{t('Danger zone')}</h2>
        <p>{t('Deletes all films, lists and the diary. If you’re signed in, your account is emptied too. The TMDB key is kept.')}</p>
        <button
          className="btn danger"
          onClick={() => window.confirm(t('Empty the WHOLE cabinet? This can’t be undone (except from a backup).')) && store.resetAll()}
        >
          <Icon name="trash" size={16} /> {t('Empty the cabinet')}
        </button>
      </section>
    </div>
  );
}
