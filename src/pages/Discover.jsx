import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorNote, FilmGrid, Loading } from '../components/FilmCard';
import { useStore } from '../lib/store';
import { api } from '../lib/tmdb';
import { DECADES, GENRES, todayISO } from '../lib/utils';

const SORTS = [
  { v: 'popularity.desc', label: 'Mais populares' },
  { v: 'vote_average.desc', label: 'Mais bem avaliados' },
  { v: 'vote_count.desc', label: 'Mais votados' },
  { v: 'primary_release_date.desc', label: 'Lançamentos recentes' },
  { v: 'primary_release_date.asc', label: 'Mais antigos' },
  { v: 'revenue.desc', label: 'Maiores bilheterias' },
];

const LANGS = [
  { v: '', label: 'Qualquer idioma' },
  { v: 'pt', label: 'Português' },
  { v: 'en', label: 'Inglês' },
  { v: 'fr', label: 'Francês' },
  { v: 'it', label: 'Italiano' },
  { v: 'es', label: 'Espanhol' },
  { v: 'de', label: 'Alemão' },
  { v: 'ja', label: 'Japonês' },
  { v: 'ko', label: 'Coreano' },
  { v: 'zh', label: 'Chinês' },
  { v: 'sv', label: 'Sueco' },
  { v: 'ru', label: 'Russo' },
];

function buildParams({ genre, decade, sort, lang }, page) {
  const p = { sort_by: sort, page };
  if (genre) p.with_genres = genre;
  if (lang) p.with_original_language = lang;
  if (decade === 'classicos') p['primary_release_date.lte'] = '1979-12-31';
  else if (decade) {
    const d = Number(decade);
    p['primary_release_date.gte'] = `${d}-01-01`;
    p['primary_release_date.lte'] = `${d + 9}-12-31`;
  }
  if (sort.startsWith('vote_average')) p['vote_count.gte'] = 300;
  if (sort.startsWith('primary_release_date')) {
    p['vote_count.gte'] = 15;
    if (!p['primary_release_date.lte'] || p['primary_release_date.lte'] > todayISO()) p['primary_release_date.lte'] = todayISO();
  }
  return p;
}

export default function Discover() {
  const { films } = useStore();
  const [sp, setSp] = useSearchParams();
  const filters = {
    genre: sp.get('genero') || '',
    decade: sp.get('decada') || '',
    sort: sp.get('ordem') || 'popularity.desc',
    lang: sp.get('idioma') || '',
  };
  const fkey = JSON.stringify(filters);
  const [hideWatched, setHideWatched] = useState(false);
  const [st, setSt] = useState({ list: [], page: 0, totalPages: 1, loading: true, error: null });
  const reqId = useRef(0);

  const load = useCallback(
    async (page, reset) => {
      const id = ++reqId.current;
      setSt((s) => ({ ...s, loading: true, error: null, ...(reset ? { list: [], page: 0 } : {}) }));
      try {
        const r = await api.discover(buildParams(JSON.parse(fkey), page));
        if (id !== reqId.current) return;
        setSt((s) => {
          const ids = new Set(reset ? [] : s.list.map((f) => f.id));
          const list = [...(reset ? [] : s.list), ...r.results.filter((f) => !ids.has(f.id))];
          return { list, page, totalPages: Math.min(r.total_pages, 500), loading: false, error: null };
        });
      } catch (error) {
        if (id === reqId.current) setSt((s) => ({ ...s, loading: false, error }));
      }
    },
    [fkey],
  );

  useEffect(() => {
    load(1, true);
  }, [load]);

  const set = (k, v) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
  };

  const list = hideWatched ? st.list.filter((f) => !films[f.id]?.watched) : st.list;

  return (
    <div className="discover">
      <header className="page-head">
        <p className="kicker">Fichário</p>
        <h1>Descobrir filmes</h1>
        <p className="lede">Vasculhe o acervo por gênero, década e idioma.</p>
      </header>

      <div className="filters">
        <label>
          <span>Gênero</span>
          <select value={filters.genre} onChange={(e) => set('genero', e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(GENRES)
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>Época</span>
          <select value={filters.decade} onChange={(e) => set('decada', e.target.value)}>
            <option value="">Todas</option>
            <option value="classicos">Clássicos (antes de 1980)</option>
            {DECADES.map((d) => (
              <option key={d} value={d}>
                Anos {String(d).slice(2)} ({d})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Idioma original</span>
          <select value={filters.lang} onChange={(e) => set('idioma', e.target.value)}>
            {LANGS.map((l) => (
              <option key={l.v} value={l.v}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Ordenar por</span>
          <select value={filters.sort} onChange={(e) => set('ordem', e.target.value === 'popularity.desc' ? '' : e.target.value)}>
            {SORTS.map((s) => (
              <option key={s.v} value={s.v}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={hideWatched} onChange={(e) => setHideWatched(e.target.checked)} />
          <span>Ocultar os que já vi</span>
        </label>
      </div>

      {st.error && <ErrorNote error={st.error} />}
      <FilmGrid films={list} empty={!st.loading && 'Nenhum filme encontrado com esses filtros.'} />
      {st.loading && <Loading />}
      {!st.loading && st.page < st.totalPages && st.list.length > 0 && (
        <div className="center">
          <button className="btn" onClick={() => load(st.page + 1, false)}>
            Abrir mais uma gaveta
          </button>
        </div>
      )}
    </div>
  );
}
