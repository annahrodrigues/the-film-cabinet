import { useState } from 'react';
import { useStore } from '../lib/store';
import { api } from '../lib/tmdb';

/** Formulário para cadastrar/validar a chave da TMDB. */
export default function KeyForm({ onSaved }) {
  const { settings, setSettings } = useStore();
  const [key, setKey] = useState(settings.tmdbKey || '');
  const [status, setStatus] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    const k = key.trim();
    if (!k) {
      setSettings({ tmdbKey: '' });
      setStatus({ ok: true, msg: 'Chave removida.' });
      return;
    }
    setStatus({ loading: true, msg: 'Testando a chave…' });
    try {
      await api.validate(k);
      setSettings({ tmdbKey: k });
      setStatus({ ok: true, msg: 'Chave válida — as gavetas estão abertas!' });
      onSaved?.();
    } catch (err) {
      setStatus({ ok: false, msg: err.message });
    }
  };

  return (
    <form className="key-form" onSubmit={save}>
      <label className="field">
        <span>Chave da API da TMDB (API Key ou Read Access Token)</span>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Cole sua chave aqui"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <button className="btn primary" disabled={status?.loading}>
        Salvar chave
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
        <p className="kicker">Bem-vindo à sua cinemateca</p>
        <h1>Antes da primeira sessão…</h1>
        <p>
          O The Film Cabinet busca pôsteres, sinopses, elencos e recomendações na <strong>TMDB</strong> (The Movie Database), um acervo
          gratuito e colaborativo. Para abrir as gavetas, você precisa de uma chave pessoal — leva dois minutos:
        </p>
        <ol className="steps">
          <li>
            Crie uma conta gratuita em{' '}
            <a href="https://www.themoviedb.org/signup" target="_blank" rel="noreferrer">
              themoviedb.org
            </a>
            .
          </li>
          <li>
            Vá em{' '}
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
              Configurações → API
            </a>{' '}
            e solicite uma chave do tipo <em>Developer</em> (uso pessoal).
          </li>
          <li>Copie a “API Key” ou o “API Read Access Token” e cole abaixo.</li>
        </ol>
        <KeyForm />
        <p className="fine">A chave fica salva só neste navegador. Seu diário e suas listas funcionam mesmo sem ela.</p>
      </div>
    </div>
  );
}
