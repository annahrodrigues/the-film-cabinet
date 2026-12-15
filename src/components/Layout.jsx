import { Component, Fragment, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSync } from '../lib/sync';
import { LanguageSwitch, t, useLang } from '../lib/i18n';
import { useInstall } from '../lib/install';
import { useGoBack, useScrollMemory } from '../lib/history';
import { CabinetPanel, ExplorePanel, ThemeSwitch } from './Panels';

class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };
  static getDerivedStateFromError(error) {
    return { error };
  }
  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }
  render() {
    if (this.state.error)
      return (
        <p className="error-note" role="alert">
          {t('The projector jammed on this screen: {msg}. Try going back or reloading the page.', { msg: t(this.state.error.message) })}
        </p>
      );
    return this.props.children;
  }
}

const TABS = [
  { label: 'Discover', to: '/', match: (p) => p === '/' || p === '/discover' },
  { label: 'Watchlist', to: '/cabinet?tab=watchlist', match: (p, tab) => p === '/cabinet' && tab === 'watchlist' },
  { label: 'Watched', to: '/cabinet?tab=watched', match: (p, tab) => p === '/cabinet' && tab === 'watched' },
  { label: 'Favorites', to: '/cabinet?tab=favorites', match: (p, tab) => p === '/cabinet' && tab === 'favorites' },
];

export default function Layout() {
  const nav = useNavigate();
  const loc = useLocation();
  const [sp] = useSearchParams();
  const [q, setQ] = useState('');
  const isHome = loc.pathname === '/';
  const sync = useSync();
  const { lang } = useLang();
  const install = useInstall();
  const goBack = useGoBack();
  useScrollMemory();

  useEffect(() => {
    if (loc.pathname === '/search') setQ(sp.get('q') || '');
  }, [loc.pathname, sp]);

  const submit = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (t) nav(`/search?q=${encodeURIComponent(t)}`);
  };

  return (
    <div className="canvas">
      <a href="#main" className="skip-link">
        {t('Skip to content')}
      </a>
      <div className="portal">
        <header className="masthead">
          <div className="header-tools">
          {install.canPrompt ? (
            <button type="button" className="account-link install-link" onClick={() => install.prompt()}>
              {t('Install app')}
            </button>
          ) : install.ios ? (
            <Link to="/settings" className="account-link install-link">
              {t('Install app')}
            </Link>
          ) : null}
          <LanguageSwitch compact />
          {sync.enabled && (
            <Link to="/account" className="account-link" aria-current={loc.pathname === '/account' ? 'page' : undefined}>
              {sync.account ? (
                <>
                  <span className="sr-only">{t('Account:')} </span>
                  {sync.account.username}
                  {sync.status.state === 'offline' || sync.status.state === 'error'
                    ? ` · ${t('not synced')}`
                    : sync.status.state === 'syncing' || sync.account.dirty
                      ? ` · ${t('saving…')}`
                      : ''}
                </>
              ) : (
                t('Sign in')
              )}
            </Link>
          )}
          </div>
          <div className="masthead-row">
            <Link to="/" className="brand">
              The Film Cabinet
            </Link>
            <form className="search" onSubmit={submit} role="search">
              <label htmlFor="search-q" className="sr-only">
                {t('Search films')}
              </label>
              <input id="search-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search films')} />
              <button className="btn primary" type="submit">
                {t('Search')}
              </button>
            </form>
          </div>
          <div className="tabs-row">
          <nav className="folder-tabs" aria-label={t('Lists')}>
            {TABS.map((tab) => {
              const active = tab.match(loc.pathname, sp.get('tab'));
              return (
                <Link key={tab.label} to={tab.to} className={`folder-tab ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                  {t(tab.label)}
                </Link>
              );
            })}
          </nav>
          </div>
        </header>

        <div className="portal-body">
          <main className="main" id="main" tabIndex={-1}>
            {!isHome && (
              <button type="button" className="btn back-btn" onClick={goBack}>
                <span aria-hidden="true">←</span> {t('Back')}
              </button>
            )}
            <ErrorBoundary resetKey={loc.pathname + loc.search}>
              <Fragment key={lang}>
                <Outlet />
              </Fragment>
            </ErrorBoundary>
          </main>
          <aside className="sidebar" aria-label={t('My cabinet and explore')}>
            <CabinetPanel />
            {/* On phones the home page shows its own Explore box right after the featured film */}
            <ExplorePanel className={isHome ? 'hide-mobile' : ''} id="explore-side" />
          </aside>
        </div>

        <footer className="footer">
          <p className="meta">
            {t('Your records are kept in this browser. Make backups in')} <Link to="/settings">{t('Settings')}</Link>.
          </p>
          <ThemeSwitch />
          <p className="meta tmdb-credit">
            {t('Film data and images from')}{' '}
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
              TMDB
            </a>
            . {t('This product uses the TMDB API but is not endorsed or certified by TMDB.')}
          </p>
        </footer>
      </div>
    </div>
  );
}
