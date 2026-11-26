import { Component, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSync } from '../lib/sync';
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
          The projector jammed on this screen: {this.state.error.message}. Try going back or reloading the page.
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

  useEffect(() => {
    if (loc.pathname === '/search') setQ(sp.get('q') || '');
  }, [loc.pathname, sp]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const submit = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (t) nav(`/search?q=${encodeURIComponent(t)}`);
  };

  return (
    <div className="canvas">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="portal">
        <header className="masthead">
          <div className="masthead-row">
            <Link to="/" className="brand">
              The Film Cabinet
            </Link>
            <form className="search" onSubmit={submit} role="search">
              <label htmlFor="search-q" className="sr-only">
                Search films
              </label>
              <input id="search-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search films" />
              <button className="btn primary" type="submit">
                Search
              </button>
            </form>
          </div>
          <div className="tabs-row">
          <nav className="folder-tabs" aria-label="Lists">
            {TABS.map((t) => {
              const active = t.match(loc.pathname, sp.get('tab'));
              return (
                <Link key={t.label} to={t.to} className={`folder-tab ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                  {t.label}
                </Link>
              );
            })}
          </nav>
          {sync.enabled && (
            <Link to="/account" className="account-link" aria-current={loc.pathname === '/account' ? 'page' : undefined}>
              {sync.account ? (
                <>
                  <span className="sr-only">Account: </span>
                  {sync.account.username}
                  {sync.status.state === 'offline' || sync.status.state === 'error'
                    ? ' · not synced'
                    : sync.status.state === 'syncing' || sync.account.dirty
                      ? ' · saving…'
                      : ''}
                </>
              ) : (
                'Sign in'
              )}
            </Link>
          )}
          </div>
        </header>

        <div className="portal-body">
          <main className="main" id="main" tabIndex={-1}>
            <ErrorBoundary resetKey={loc.pathname + loc.search}>
              <Outlet />
            </ErrorBoundary>
          </main>
          <aside className="sidebar" aria-label="My cabinet and explore">
            <CabinetPanel />
            {/* On phones the home page shows its own Explore box right after the featured film */}
            <ExplorePanel className={isHome ? 'hide-mobile' : ''} id="explore-side" />
          </aside>
        </div>

        <footer className="footer">
          <p className="meta">
            Your records are kept in this browser. Make backups in <Link to="/settings">Settings</Link>.
          </p>
          <ThemeSwitch />
          <p className="meta tmdb-credit">
            Film data and images from{' '}
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
              TMDB
            </a>
            . This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </footer>
      </div>
    </div>
  );
}
