import { Component, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import Icon from './Icon';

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
        <div className="error-note">
          The projector jammed on this screen: {this.state.error.message}. Try going back or reloading the page.
        </div>
      );
    return this.props.children;
  }
}

export default function Layout() {
  const { films } = useStore();
  const nav = useNavigate();
  const loc = useLocation();
  const [sp] = useSearchParams();
  const [q, setQ] = useState('');

  useEffect(() => {
    if (loc.pathname === '/search') setQ(sp.get('q') || '');
  }, [loc.pathname, sp]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const counts = Object.values(films).reduce(
    (a, f) => ({ watched: a.watched + (f.watched ? 1 : 0), watchlist: a.watchlist + (f.watchlist ? 1 : 0) }),
    { watched: 0, watchlist: 0 },
  );

  const inCabinet = loc.pathname === '/cabinet';
  const inWatchlist = inCabinet && sp.get('tab') === 'watchlist';

  const submit = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (t) nav(`/search?q=${encodeURIComponent(t)}`);
  };

  return (
    <div className="app">
      <header className="marquee">
        <div className="marquee-inner">
          <Link to="/" className="logo" aria-label="The Film Cabinet — home">
            <span className="logo-top">The</span>
            <span className="logo-main">Film Cabinet</span>
            <span className="logo-sub">a private film archive · est. 2026</span>
          </Link>
          <form className="search" onSubmit={submit} role="search">
            <Icon name="search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search films, directors, actors…" aria-label="Search" />
          </form>
        </div>
        <nav className="drawers" aria-label="Main">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/discover">Discover</NavLink>
          <Link to="/cabinet" className={inCabinet && !inWatchlist ? 'active' : ''}>
            My Cabinet <span className="count">{counts.watched}</span>
          </Link>
          <Link to="/cabinet?tab=watchlist" className={inWatchlist ? 'active' : ''}>
            Watchlist <span className="count">{counts.watchlist}</span>
          </Link>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
      </header>
      <main className="page">
        <ErrorBoundary resetKey={loc.pathname + loc.search}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <footer className="footer">
        <div className="footer-rule" aria-hidden>✦ ✦ ✦</div>
        <p>
          The Film Cabinet — your records are kept in this browser. Make backups in <Link to="/settings">Settings</Link>.
        </p>
        <p className="tmdb-credit">
          Film data and images provided by{' '}
          <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
            TMDB
          </a>
          . This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </footer>
    </div>
  );
}
