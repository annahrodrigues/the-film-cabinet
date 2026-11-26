import { useState } from 'react';
import { useStore } from '../lib/store';
import { api, hasKey } from '../lib/tmdb';
import { t } from '../lib/i18n';

/** Form to save and validate the TMDB key. */
export default function KeyForm({ onSaved }) {
  const { settings, setSettings } = useStore();
  const [key, setKey] = useState(settings.tmdbKey || '');
  const [status, setStatus] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    const k = key.trim();
    if (!k) {
      setSettings({ tmdbKey: '' });
      setStatus({ ok: true, msg: t('Key removed.') });
      return;
    }
    setStatus({ loading: true, msg: t('Testing the key…') });
    try {
      await api.validate(k);
      setSettings({ tmdbKey: k });
      setStatus({ ok: true, msg: t('Valid key — the drawers are open!') });
      onSaved?.();
    } catch (err) {
      setStatus({ ok: false, msg: t(err.message) });
    }
  };

  return (
    <form className="key-form" onSubmit={save}>
      <label className="field">
        <span>{t('TMDB API key (API Key or Read Access Token)')}</span>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={t('Paste your key here')}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <button className="btn primary" disabled={status?.loading}>
        {t('Save key')}
      </button>
      {status && <p className={`status ${status.ok === false ? 'bad' : status.ok ? 'good' : ''}`}>{status.msg}</p>}
    </form>
  );
}

export function NeedsKey({ children }) {
  const { settings } = useStore();
  if (settings.tmdbKey || hasKey()) return children;
  return (
    <div className="welcome">
      <div className="welcome-card">
        <p className="kicker">{t('Welcome to your film archive')}</p>
        <h1>{t('Before the first screening…')}</h1>
        <p>
          {t('The Film Cabinet pulls posters, synopses, casts and recommendations from TMDB (The Movie Database), a free, community-built archive. To open the drawers you need a personal key — it takes two minutes:')}
        </p>
        <ol className="steps">
          <li>
            {t('Create a free account at')}{' '}
            <a href="https://www.themoviedb.org/signup" target="_blank" rel="noreferrer">
              themoviedb.org
            </a>
            .
          </li>
          <li>
            {t('Go to')}{' '}
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
              {t('Settings → API')}
            </a>{' '}
            {t('and request a Developer key (personal use).')}
          </li>
          <li>{t('Copy the “API Key” or the “API Read Access Token” and paste it below.')}</li>
        </ol>
        <KeyForm />
        <p className="fine">{t('The key is saved in this browser (and in your account, if you sign in). Your diary and lists work even without it.')}</p>
      </div>
    </div>
  );
}
