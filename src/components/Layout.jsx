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
          O projetor emperrou nesta tela: {this.state.error.message}. Tente voltar ou recarregar a página.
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
    if (loc.pathname === '/busca') setQ(sp.get('q') || '');
  }, [loc.pathname, sp]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const counts = Object.values(films).reduce(
    (a, f) => ({ watched: a.watched + (f.watched ? 1 : 0), watchlist: a.watchlist + (f.watchlist ? 1 : 0) }),
    { watched: 0, watchlist: 0 },
  );

  const inCabinet = loc.pathname === '/gabinete';
  const inWatchlist = inCabinet && sp.get('aba') === 'quero-ver';

  const submit = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (t) nav(`/busca?q=${encodeURIComponent(t)}`);
  };

  return (
    <div className="app">
      <header className="marquee">
        <div className="marquee-inner">
          <Link to="/" className="logo" aria-label="The Film Cabinet — início">
            <span className="logo-top">The</span>
            <span className="logo-main">Film Cabinet</span>
            <span className="logo-sub">cinemateca particular · est. 2026</span>
          </Link>
          <form className="search" onSubmit={submit} role="search">
            <Icon name="search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar filme, diretor, ator…" aria-label="Buscar" />
          </form>
        </div>
        <nav className="drawers" aria-label="Principal">
          <NavLink to="/" end>
            Início
          </NavLink>
          <NavLink to="/descobrir">Descobrir</NavLink>
          <Link to="/gabinete" className={inCabinet && !inWatchlist ? 'active' : ''}>
            Meu Gabinete <span className="count">{counts.watched}</span>
          </Link>
          <Link to="/gabinete?aba=quero-ver" className={inWatchlist ? 'active' : ''}>
            Quero ver <span className="count">{counts.watchlist}</span>
          </Link>
          <NavLink to="/ajustes">Ajustes</NavLink>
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
          The Film Cabinet — seus registros ficam guardados neste navegador. Faça backups em <Link to="/ajustes">Ajustes</Link>.
        </p>
        <p className="tmdb-credit">
          Dados e imagens de filmes fornecidos pela{' '}
          <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
            TMDB
          </a>
          . Este produto usa a API da TMDB, mas não é endossado nem certificado por ela.
        </p>
      </footer>
    </div>
  );
}
