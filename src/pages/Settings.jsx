import { useRef, useState } from 'react';
import KeyForm from '../components/KeyForm';
import Icon from '../components/Icon';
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
    setBackupMsg({ ok: true, msg: 'Backup baixado.' });
  };

  const pickBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.films || !Array.isArray(data.diary)) throw new Error('Arquivo não parece um backup do The Film Cabinet.');
      setPending(data);
      setBackupMsg(null);
    } catch (err) {
      setBackupMsg({ ok: false, msg: err.message });
    }
  };

  const applyBackup = (mode) => {
    if (mode === 'replace' && !window.confirm('Substituir tudo o que está guardado agora pelo backup?')) return;
    store.importBackup(pending, mode);
    setBackupMsg({ ok: true, msg: `Backup restaurado (${Object.keys(pending.films).length} filmes, ${pending.diary.length} registros).` });
    setPending(null);
  };

  const importLetterboxd = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    try {
      setLb({ phase: 'reading' });
      const parsed = await readFiles(files);
      if (!parsed.length) throw new Error('Nenhum CSV do Letterboxd reconhecido. Envie o .zip exportado ou os arquivos diary/ratings/watched/watchlist.csv.');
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
        <p className="kicker">Sala de máquinas</p>
        <h1>Ajustes</h1>
      </header>

      <section className="panel">
        <h3 className="mini-title">Chave da TMDB</h3>
        <p>
          É ela que traz pôsteres, sinopses e recomendações. Obtenha uma gratuitamente em{' '}
          <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
            themoviedb.org/settings/api
          </a>
          .
        </p>
        <KeyForm />
      </section>

      <section className="panel">
        <h3 className="mini-title">Backup</h3>
        <p>
          Seu gabinete fica salvo apenas neste navegador. Baixe um backup de vez em quando — e use-o para levar seus dados para outro
          computador ou celular.
        </p>
        <div className="btn-row">
          <button className="btn" onClick={doExport}>
            <Icon name="download" size={16} /> Baixar backup (.json)
          </button>
          <button className="btn" onClick={() => backupInput.current?.click()}>
            <Icon name="upload" size={16} /> Restaurar backup
          </button>
          <input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={pickBackup} />
        </div>
        {pending && (
          <div className="confirm-box">
            <p>
              Backup com <strong>{Object.keys(pending.films).length}</strong> filmes e <strong>{pending.diary.length}</strong> registros. Como
              restaurar?
            </p>
            <div className="btn-row">
              <button className="btn primary" onClick={() => applyBackup('merge')}>
                Mesclar com o atual
              </button>
              <button className="btn danger" onClick={() => applyBackup('replace')}>
                Substituir tudo
              </button>
              <button className="btn ghost" onClick={() => setPending(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        {backupMsg && <p className={`status ${backupMsg.ok ? 'good' : 'bad'}`}>{backupMsg.msg}</p>}
      </section>

      <section className="panel">
        <h3 className="mini-title">Importar do Letterboxd</h3>
        <p>
          No Letterboxd, vá em <em>Settings → Data → Export your data</em> e envie aqui o <strong>.zip</strong> baixado (ou os arquivos .csv).
          Diário, notas, resenhas, curtidas (viram favoritos) e watchlist são trazidos. Nada é apagado.
        </p>
        <div className="btn-row">
          <button className="btn" onClick={() => lbInput.current?.click()} disabled={!store.settings.tmdbKey || lb?.phase === 'matching' || lb?.phase === 'reading'}>
            <Icon name="upload" size={16} /> Escolher arquivo do Letterboxd
          </button>
          <input ref={lbInput} type="file" accept=".zip,.csv" multiple hidden onChange={importLetterboxd} />
        </div>
        {!store.settings.tmdbKey && <p className="fine">Configure a chave da TMDB primeiro — ela é usada para identificar cada filme.</p>}
        {lb?.phase === 'reading' && <p className="status">Lendo arquivos…</p>}
        {lb?.phase === 'matching' && (
          <div className="status">
            Identificando filmes na TMDB: {lb.done} de {lb.total}
            <span className="progress-bar">
              <span style={{ width: `${lb.total ? (lb.done / lb.total) * 100 : 0}%` }} />
            </span>
          </div>
        )}
        {lb?.phase === 'error' && <p className="status bad">{lb.msg}</p>}
        {lb?.phase === 'done' && (
          <div className="status good">
            {lb.matched} filmes importados.
            {lb.failed.length > 0 && (
              <details>
                <summary>{lb.failed.length} não foram encontrados</summary>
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

      <section className="panel danger-zone">
        <h3 className="mini-title">Zona de perigo</h3>
        <p>Apaga todos os filmes, listas e o diário deste navegador. A chave da TMDB é mantida.</p>
        <button
          className="btn danger"
          onClick={() => window.confirm('Apagar TODO o gabinete? Isso não pode ser desfeito (a não ser com um backup).') && store.resetAll()}
        >
          <Icon name="trash" size={16} /> Esvaziar o gabinete
        </button>
      </section>
    </div>
  );
}
