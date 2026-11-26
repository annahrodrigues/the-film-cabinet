import { useState } from 'react';
import { useStore } from '../lib/store';
import { api } from '../lib/tmdb';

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
      setStatus({ ok: true, msg: 'Key removed.' });
      return;
    }
    setStatus({ loading: true, msg: 'Testing the key…' });
    try {
      await api.validate(k);
      setSettings({ tmdbKey: k });
      setStatus({ ok: true, msg: 'Valid key — the drawers are open!' });
      onSaved?.();
    } catch (err) {
      setStatus({ ok: false, msg: err.message });
    }
  };

  return (
    <form className="key-form" onSubmit={save}>
      <label className="field">
        <span>TMDB API key (API Key or Read Access Token)</span>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Paste your key here"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <button className="btn primary" disabled={status?.loading}>
        Save key
      </button>
      {status && <p className={`status ${status.ok === false ? 'bad' : status.ok ? 'good' : ''}`}>{status.msg}</p>}
    </form>
  );
}

export function NeedsKey({ children }) {
  const { settings } = useStore();
  if (settings.tmdbKey) return children;
  return (
    <div className="welcome">
      <div className="welcome-card">
        <p className="kicker">Welcome to your film archive</p>
        <h1>Before the first screening…</h1>
        <p>
          The Film Cabinet pulls posters, synopses, casts and recommendations from <strong>TMDB</strong> (The Movie Database), a free,
          community-built archive. To open the drawers you need a personal key — it takes two minutes:
        </p>
        <ol className="steps">
          <li>
            Create a free account at{' '}
            <a href="https://www.themoviedb.org/signup" target="_blank" rel="noreferrer">
              themoviedb.org
            </a>
            .
          </li>
          <li>
            Go to{' '}
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
              Settings → API
            </a>{' '}
            and request a <em>Developer</em> key (personal use).
          </li>
          <li>Copy the “API Key” or the “API Read Access Token” and paste it below.</li>
        </ol>
        <KeyForm />
        <p className="fine">The key is stored only in this browser. Your diary and lists work even without it.</p>
      </div>
    </div>
  );
}
