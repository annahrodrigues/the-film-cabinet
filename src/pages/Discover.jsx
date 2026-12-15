import { useCallback, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorNote, FilmGrid, Loading } from '../components/FilmCard';
import { useStore } from '../lib/store';
import { api } from '../lib/tmdb';
import { countryList, DECADES, GENRES, genreLabel, todayISO } from '../lib/utils';
import { t } from '../lib/i18n';
import { useKept } from '../lib/history';

/** Options for the "browse by" lists, in the current language. */
function directory(by) {
  if (by === 'genre') return Object.keys(GENRES).map((id) => [id, genreLabel(id)]).sort((a, b) => a[1].localeCompare(b[1]));
  if (by === 'decade') return [['classics', t('Classics (before 1980)')], ...DECADES.map((d) => [String(d), t('{d}s', { d })])];
  if (by === 'country') return countryList().sort((a, b) => a[1].localeCompare(b[1]));
  return null;
}

const BROWSE_TITLES = { genre: 'Browse by genre', decade: 'Browse by decade', country: 'Browse by country' };

const SORTS = [
  { v: 'popularity.desc', label: 'Most popular' },
  { v: 'vote_average.desc', label: 'Highest rated' },
  { v: 'vote_count.desc', label: 'Most voted' },
  { v: 'primary_release_date.desc', label: 'Newest releases' },
  { v: 'primary_release_date.asc', label: 'Oldest' },
  { v: 'revenue.desc', label: 'Highest grossing' },
];

const LANGS = [
  { v: '', label: 'Any language' },
  { v: 'pt', label: 'Portuguese' },
  { v: 'en', label: 'English' },
  { v: 'fr', label: 'French' },
  { v: 'it', label: 'Italian' },
  { v: 'es', label: 'Spanish' },
  { v: 'de', label: 'German' },
  { v: 'ja', label: 'Japanese' },
  { v: 'ko', label: 'Korean' },
  { v: 'zh', label: 'Chinese' },
  { v: 'sv', label: 'Swedish' },
  { v: 'ru', label: 'Russian' },
];

function buildParams({ genre, decade, sort, lang, country }, page) {
  const p = { sort_by: sort, page };
  if (genre) p.with_genres = genre;
  if (lang) p.with_original_language = lang;
  if (country) p.with_origin_country = country;
  if (decade === 'classics') p['primary_release_date.lte'] = '1979-12-31';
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
    genre: sp.get('genre') || '',
    decade: sp.get('decade') || '',
    sort: sp.get('sort') || 'popularity.desc',
    lang: sp.get('lang') || '',
    country: sp.get('country') || '',
  };
  const by = sp.get('by');
  const fkey = JSON.stringify(filters);
  const [hideWatched, setHideWatched] = useKept('hideWatched', false);
  const [st, setSt] = useKept('films', { list: [], page: 0, totalPages: 1, loading: true, error: null });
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
          return { fkey, list, page, totalPages: Math.min(r.total_pages, 500), loading: false, error: null };
        });
      } catch (error) {
        if (id === reqId.current) setSt((s) => ({ ...s, loading: false, error }));
      }
    },
    [fkey, setSt],
  );

  useEffect(() => {
    // coming back to this screen: the films it had are still here
    if (st.fkey === fkey && !st.loading && !st.error) {
      reqId.current++; // drop any request still on its way
      return;
    }
    load(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const set = (k, v) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete('by');
    setSp(n, { replace: true });
  };
  const pickLink = (k, v) => {
    const n = new URLSearchParams(sp);
    n.delete('by');
    n.set(k, v);
    return `/discover?${n}`;
  };

  const list = hideWatched ? st.list.filter((f) => !films[f.id]?.watched) : st.list;

  return (
    <div className="discover">
      <header className="page-head">
        <p className="kicker">{t('Card catalog')}</p>
        <h1 className="page-title">{t('Discover films')}</h1>
        <p className="meta">{t('Browse the archive by genre, decade, country and language.')}</p>
      </header>

      {by && directory(by) && (
        <section className="directory" aria-labelledby="directory-title">
          <h2 className="section-title" id="directory-title">
            {t(BROWSE_TITLES[by])}
          </h2>
          <ul className="directory-list">
            {directory(by).map(([v, label]) => (
              <li key={v}>
                <Link to={pickLink(by, v)}>{label}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="filters">
        <label>
          <span>{t('Genre')}</span>
          <select value={filters.genre} onChange={(e) => set('genre', e.target.value)}>
            <option value="">{t('All')}</option>
            {directory('genre')
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>{t('Era')}</span>
          <select value={filters.decade} onChange={(e) => set('decade', e.target.value)}>
            <option value="">{t('All')}</option>
            <option value="classics">{t('Classics (before 1980)')}</option>
            {DECADES.map((d) => (
              <option key={d} value={d}>
                {t('{d}s', { d })}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('Country')}</span>
          <select value={filters.country} onChange={(e) => set('country', e.target.value)}>
            <option value="">{t('All')}</option>
            {directory('country').map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('Original language')}</span>
          <select value={filters.lang} onChange={(e) => set('lang', e.target.value)}>
            {LANGS.map((l) => (
              <option key={l.v} value={l.v}>
                {t(l.label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('Sort by')}</span>
          <select value={filters.sort} onChange={(e) => set('sort', e.target.value === 'popularity.desc' ? '' : e.target.value)}>
            {SORTS.map((s) => (
              <option key={s.v} value={s.v}>
                {t(s.label)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={hideWatched} onChange={(e) => setHideWatched(e.target.checked)} />
          <span>{t('Hide films I’ve seen')}</span>
        </label>
      </div>

      {st.error && <ErrorNote error={st.error} />}
      <FilmGrid films={list} empty={!st.loading && t('No films match these filters.')} />
      {st.loading && <Loading />}
      {!st.loading && st.page < st.totalPages && st.list.length > 0 && (
        <div className="center">
          <button type="button" className="btn" onClick={() => load(st.page + 1, false)}>
            {t('Load more films')}
          </button>
        </div>
      )}
    </div>
  );
}
