import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { normalizeUsername, syncLabel, useSync } from '../lib/sync';
import { t, tn } from '../lib/i18n';

const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

function SignInForm() {
  const { signIn } = useSync();
  const { films, diary } = useStore();
  const nav = useNavigate();
  const [mode, setMode] = useState('login'); // login | signup
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState(null);
  const localCount = Object.values(films).length + diary.length;

  const submit = async (e) => {
    e.preventDefault();
    const u = normalizeUsername(username);
    if (!USERNAME_RE.test(u)) return setState({ error: t('Usernames use 3–30 letters, numbers, dots, dashes or underscores.') });
    if (mode === 'signup' && password.length < 8) return setState({ error: t('Use a password with at least 8 characters.') });
    if (mode === 'signup' && password !== confirm) return setState({ error: t('The passwords don’t match.') });
    setState({ loading: true });
    try {
      await signIn(mode, u, password);
      nav('/cabinet');
    } catch (err) {
      setState({ error: t(err.message) });
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setState(null);
    setConfirm('');
  };

  return (
    <>
      <nav className="subnav" aria-label={t('Account')}>
        <button type="button" aria-pressed={mode === 'login'} onClick={() => switchMode('login')}>
          {t('Sign in')}
        </button>
        <button type="button" aria-pressed={mode === 'signup'} onClick={() => switchMode('signup')}>
          {t('Create account')}
        </button>
      </nav>

      <form className="account-form" onSubmit={submit} noValidate>
        <label className="field">
          <span>{t('Username')}</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
        <label className="field">
          <span>{t('Password')}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            required
          />
        </label>
        {mode === 'signup' && (
          <label className="field">
            <span>{t('Repeat password')}</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </label>
        )}
        {localCount > 0 && (
          <p className="meta">
            {tn(localCount, 'What you’ve already saved in this browser ({n} item) will be added to your account.', 'What you’ve already saved in this browser ({n} items) will be added to your account.')}
          </p>
        )}
        {mode === 'signup' && (
          <p className="meta">{t('There’s no email and no password recovery — choose something you’ll remember, and keep a backup now and then.')}</p>
        )}
        <div className="actions">
          <button className="btn primary" type="submit" disabled={state?.loading}>
            {state?.loading ? t('One moment…') : mode === 'signup' ? t('Create account') : t('Sign in')}
          </button>
        </div>
        {state?.error && (
          <p className="status bad" role="alert">
            {state.error}
          </p>
        )}
      </form>
    </>
  );
}

function SignedIn() {
  const { account, status, signOut, syncNow, deleteAccount } = useSync();
  const [clearLocal, setClearLocal] = useState(true);
  const [delPw, setDelPw] = useState('');
  const [delState, setDelState] = useState(null);

  const doDelete = async (e) => {
    e.preventDefault();
    if (!window.confirm(t('Delete your account and everything saved in it? This can’t be undone. Your cabinet stays in this browser.'))) return;
    setDelState({ loading: true });
    try {
      await deleteAccount(delPw);
      setDelState({ done: true });
    } catch (err) {
      setDelState({ error: t(err.message) });
    }
  };

  return (
    <>
      <section className="panel settings-panel">
        <h2 className="panel-title">{t('Signed in as {user}', { user: account.username })}</h2>
        <p role="status" className={status.state === 'error' ? 'status bad' : 'meta'}>
          {syncLabel(account, status)}
        </p>
        <p>{t('Your watched films, watchlist, favorites, ratings, diary and TMDB key are kept in your account and stay in sync on every device where you sign in.')}</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => syncNow()} disabled={status.state === 'syncing'}>
            {t('Sync now')}
          </button>
        </div>
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-title">{t('Sign out')}</h2>
        <label className="check">
          <input type="checkbox" checked={clearLocal} onChange={(e) => setClearLocal(e.target.checked)} />
          <span>{t('Also remove my cabinet from this browser (it stays in your account)')}</span>
        </label>
        <div className="actions">
          <button type="button" className="btn" onClick={() => signOut({ clearLocal })}>
            {t('Sign out')}
          </button>
        </div>
      </section>

      <section className="panel settings-panel danger-zone">
        <h2 className="panel-title">{t('Delete account')}</h2>
        <p>{t('Removes your account and the copy saved in it. What’s in this browser is kept.')}</p>
        <form className="actions" onSubmit={doDelete}>
          <label className="sr-only" htmlFor="del-pw">
            {t('Password')}
          </label>
          <input id="del-pw" type="password" placeholder={t('Your password')} value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" required />
          <button type="submit" className="btn danger" disabled={!delPw || delState?.loading}>
            {t('Delete account')}
          </button>
        </form>
        {delState?.error && (
          <p className="status bad" role="alert">
            {delState.error}
          </p>
        )}
      </section>
    </>
  );
}

export default function Account() {
  const { enabled, account } = useSync();
  return (
    <div className="account">
      <header className="page-head">
        <p className="kicker">{t('Account')}</p>
        <h1 className="page-title">{account ? t('Your account') : t('Sign in')}</h1>
        {!account && <p className="meta">{t('Sign in to keep your cabinet in sync between your phone and your computer.')}</p>}
      </header>
      {!enabled ? (
        <p className="empty">{t('Sign-in isn’t set up on this copy of the site yet. Everything is saved in this browser.')}</p>
      ) : account ? (
        <SignedIn />
      ) : (
        <SignInForm />
      )}
      <p className="meta account-foot">
        {t('Prefer files? You can always download a backup in')} <Link to="/settings">{t('Settings')}</Link>.
      </p>
    </div>
  );
}
