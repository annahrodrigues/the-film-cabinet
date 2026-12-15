import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FilmGrid, Poster } from '../components/FilmCard';
import Modal from '../components/Modal';
import StarRating from '../components/StarRating';
import { useStore } from '../lib/store';
import { api, hasKey } from '../lib/tmdb';
import { t, tn } from '../lib/i18n';
import { useKept } from '../lib/history';
import { GENRES, genreLabel, formatRuntime, formatStars, isoFromTs, monthName, shuffle, yearOf } from '../lib/utils';

const TABS = [
  { k: 'diary', label: 'Diary' },
  { k: 'watched', label: 'Watched' },
  { k: 'watchlist', label: 'Watchlist' },
  { k: 'favorites', label: 'Favorites' },
  { k: 'ratings', label: 'Ratings' },
  { k: 'stats', label: 'Stats' },
];

const SORTS = {
  recent: { label: 'Most recent', fn: (key) => (a, b) => (b[key] || 0) - (a[key] || 0) },
  title: { label: 'Title (A–Z)', fn: () => (a, b) => (a.title || '').localeCompare(b.title || '', 'en') },
  newest: { label: 'Release (newest)', fn: () => (a, b) => (b.release_date || '').localeCompare(a.release_date || '') },
  oldest: { label: 'Release (oldest)', fn: () => (a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999') },
  rating: { label: 'Your rating', fn: () => (a, b) => (b.rating ?? -1) - (a.rating ?? -1) },
};

export default function Cabinet() {
  const store = useStore();
  const [sp] = useSearchParams();
  const tab = sp.get('tab') || 'diary';
  const all = Object.values(store.films);
  const watched = all.filter((f) => f.watched);
  const watchlist = all.filter((f) => f.watchlist);
  const favorites = all.filter((f) => f.favorite);
  const rated = all.filter((f) => f.rating != null);
  const counts = { diary: store.diary.length, watched: watched.length, watchlist: watchlist.length, favorites: favorites.length, ratings: rated.length };

  return (
    <div className="cabinet">
      <header className="page-head">
        <p className="kicker">{t('Personal archive')}</p>
        <h1 className="page-title">{t('My cabinet')}</h1>
        <p className="meta">
          {t('{w} watched · {l} on watchlist', { w: watched.length, l: watchlist.length })} · {tn(favorites.length, '{n} favorite', '{n} favorites')} ·{' '}
          {tn(store.diary.length, '{n} entry', '{n} entries')}
        </p>
      </header>

      <nav className="subnav" aria-label={t('Cabinet sections')}>
        {TABS.map((tb) => (
          <Link key={tb.k} to={tb.k === 'diary' ? '/cabinet' : `/cabinet?tab=${tb.k}`} aria-current={tab === tb.k ? 'page' : undefined}>
            {t(tb.label)}
            {counts[tb.k] != null && <span className="num"> {counts[tb.k]}</span>}
          </Link>
        ))}
      </nav>

      {tab === 'diary' && <Diary />}
      {tab === 'watched' && <SortedGrid films={watched} recentKey="watchedAt" empty={t('No films marked as watched yet.')} />}
      {tab === 'watchlist' && <Watchlist films={watchlist} />}
      {tab === 'favorites' && <Favorites films={favorites} />}
      {tab === 'ratings' && <Ratings films={rated} />}
      {tab === 'stats' && <Stats />}
    </div>
  );
}

function SortedGrid({ films, recentKey, empty, extra }) {
  const [sort, setSort] = useKept(`sort:${recentKey}`, 'recent');
  const list = useMemo(() => [...films].sort(SORTS[sort].fn(recentKey)), [films, sort, recentKey]);
  return (
    <>
      {films.length > 0 && (
        <div className="grid-toolbar">
          <label>
            <span className="typed small">{t('Sort')}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {t(s.label)}
                </option>
              ))}
            </select>
          </label>
          {extra}
        </div>
      )}
      <FilmGrid films={list} empty={empty} />
    </>
  );
}

/** Fetch director info for saved films that don't have it yet (older entries, films added from lists). */
function useDirectorBackfill(films) {
  const { refreshMeta } = useStore();
  const requested = useRef(new Set());
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!hasKey()) return;
    const todo = films.filter((f) => !f.directors && !requested.current.has(f.id)).map((f) => f.id);
    if (!todo.length) return;
    todo.forEach((id) => requested.current.add(id));
    setPending((p) => p + todo.length);
    let idx = 0;
    const worker = async () => {
      while (idx < todo.length) {
        const id = todo[idx++];
        try {
          refreshMeta(await api.movieCredits(id));
        } catch {
          /* leave it without a director */
        }
        setPending((p) => p - 1);
      }
    };
    for (let i = 0; i < Math.min(4, todo.length); i++) worker();
  }, [films, refreshMeta]);
  return pending;
}

const yearMatches = (film, year) => {
  const y = yearOf(film.release_date);
  return year.endsWith('s') ? y.slice(0, 3) === year.slice(0, 3) : y === year;
};

function Watchlist({ films }) {
  const [sp, setSp] = useSearchParams();
  const genre = sp.get('genre') || '';
  const year = sp.get('year') || '';
  const director = sp.get('director') || '';
  const pending = useDirectorBackfill(films);
  const [pick, setPick] = useState(null);

  const options = useMemo(() => {
    const genres = {};
    const years = new Set();
    const directors = {};
    for (const f of films) {
      for (const g of f.genre_ids || []) if (GENRES[g]) genres[g] = (genres[g] || 0) + 1;
      const y = yearOf(f.release_date);
      if (y) years.add(y);
      for (const d of f.directors || []) directors[d.id] = { name: d.name, n: (directors[d.id]?.n || 0) + 1 };
    }
    const yearList = [...years].sort().reverse();
    return {
      genres: Object.entries(genres).sort((a, b) => genreLabel(a[0]).localeCompare(genreLabel(b[0]))),
      decades: [...new Set(yearList.map((y) => `${y.slice(0, 3)}0s`))],
      years: yearList,
      directors: Object.entries(directors).sort((a, b) => b[1].n - a[1].n || a[1].name.localeCompare(b[1].name)),
    };
  }, [films]);

  const filtered = films.filter(
    (f) =>
      (!genre || f.genre_ids?.includes(Number(genre))) &&
      (!year || yearMatches(f, year)) &&
      (!director || f.directors?.some((d) => String(d.id) === director)),
  );
  const active = genre || year || director;

  const setFilter = (k, v) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    setSp(n, { replace: true });
  };
  const clear = () => setSp({ tab: 'watchlist' }, { replace: true });
  const roll = () => setPick(shuffle(filtered.filter((f) => f.id !== pick?.id))[0] || filtered[0]);

  if (!films.length) return <p className="empty">{t('Your watchlist is empty. Use + Watchlist on any film to save it for later.')}</p>;

  return (
    <>
      <div className="filters" role="group" aria-label={t('Filter your watchlist')}>
        <label>
          <span>{t('Genre')}</span>
          <select value={genre} onChange={(e) => setFilter('genre', e.target.value)}>
            <option value="">{t('All genres')}</option>
            {options.genres.map(([g, n]) => (
              <option key={g} value={g}>
                {genreLabel(g)} ({n})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('Year')}</span>
          <select value={year} onChange={(e) => setFilter('year', e.target.value)}>
            <option value="">{t('All years')}</option>
            <optgroup label={t('Decades')}>
              {options.decades.map((d) => (
                <option key={d} value={d}>
                  {t('{d}s', { d: d.slice(0, 4) })}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('Years')}>
              {options.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label>
          <span>{t('Director')}</span>
          <select value={director} onChange={(e) => setFilter('director', e.target.value)} disabled={!options.directors.length && !director}>
            <option value="">{t('All directors')}</option>
            {options.directors.map(([id, d]) => (
              <option key={id} value={id}>
                {d.name}
                {d.n > 1 ? ` (${d.n})` : ''}
              </option>
            ))}
          </select>
        </label>
        <p className="filter-note meta" role="status">
          {active ? t('Showing {n} of {total}', { n: filtered.length, total: films.length }) : tn(films.length, '{n} film', '{n} films')}
          {active && (
            <>
              {' · '}
              <button type="button" className="link-btn inline" onClick={clear}>
                {t('Clear filters')}
              </button>
            </>
          )}
          {pending > 0 && <span className="block">{t('Looking up directors… {n} left', { n: pending })}</span>}
          {!hasKey() && <span className="block">{t('Add your TMDB key in Settings to filter by director.')}</span>}
        </p>
      </div>
      <SortedGrid
        films={filtered}
        recentKey="addedAt"
        empty={t('No films on your watchlist match these filters.')}
        extra={
          filtered.length > 1 && (
            <button type="button" className="btn" onClick={roll}>
              {t('Pick tonight’s film')}
            </button>
          )
        }
      />
      {pick && (
        <Modal title={t('Tonight’s feature is…')} onClose={() => setPick(null)} className="pick-modal">
          <div className="pick">
            <Link to={`/film/${pick.id}`} onClick={() => setPick(null)}>
              <Poster path={pick.poster_path} title={pick.title} size="w342" />
            </Link>
            <h3 className="list-card-title">{pick.title}</h3>
            <p className="typed">{yearOf(pick.release_date)}</p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={roll}>
                {t('Pick another')}
              </button>
              <Link className="btn primary" to={`/film/${pick.id}`} onClick={() => setPick(null)}>
                {t('Open the film')}
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

const DEPT = { Directing: 'Director', Acting: 'Actor', Writing: 'Writer', Camera: 'Cinematographer', Editing: 'Editor', Sound: 'Composer' };

function PeopleSection({ title, people, first }) {
  const { films } = useStore();
  const watched = Object.values(films).filter((f) => f.watched);
  return (
    <section className={first ? '' : 'section'} aria-labelledby={`fav-${title}`}>
      <h2 className="section-title section-gap" id={`fav-${title}`}>
        {title}
      </h2>
      <div className="film-grid">
        {people.map((p) => {
          const seen = watched.filter((f) => f.directors?.some((d) => d.id === p.id)).length;
          return (
            <article className="film-card" key={p.id}>
              <Link to={`/person/${p.id}`} className="poster-link" tabIndex={-1} aria-hidden="true">
                <Poster path={p.profile_path} title={p.name} size="w185" />
              </Link>
              <h3 className="card-title">
                <Link to={`/person/${p.id}`}>{p.name}</Link>
              </h3>
              <p className="meta">
                {t(DEPT[p.known_for_department] || p.known_for_department || 'Person')}
                {seen > 0 && ` · ${tn(seen, '{n} film watched', '{n} films watched')}`}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Favorites({ films }) {
  const { people } = useStore();
  const list = Object.values(people).sort((a, b) => a.name.localeCompare(b.name));
  const directors = list.filter((p) => p.known_for_department === 'Directing');
  const others = list.filter((p) => p.known_for_department !== 'Directing');
  return (
    <>
      {directors.length > 0 && <PeopleSection title={t('Directors')} people={directors} first />}
      {others.length > 0 && <PeopleSection title={t('People')} people={others} first={!directors.length} />}
      <section className={list.length ? 'section' : ''} aria-label={t('Favorite films')}>
        {list.length > 0 && <h2 className="section-title section-gap">{t('Films')}</h2>}
        <SortedGrid films={films} recentKey="updatedAt" empty={t('No favorite films yet — use ♡ Favorite on a film page.')} />
      </section>
      {!directors.length && (
        <p className="hint meta">{t('Tip: open a director’s page and use ♡ Favorite director to keep them here.')}</p>
      )}
    </>
  );
}

function Ratings({ films }) {
  if (!films.length) return <p className="empty">{t('You haven’t rated any films yet.')}</p>;
  const groups = {};
  for (const f of films) (groups[f.rating] ||= []).push(f);
  return Object.keys(groups)
    .map(Number)
    .sort((a, b) => b - a)
    .map((r) => (
      <section key={r} className="rating-group">
        <h3 className="rating-head">
          <StarRating value={r} readOnly size={20} /> <span className="count">{groups[r].length}</span>
        </h3>
        <FilmGrid films={groups[r].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'en'))} />
      </section>
    ));
}

function Diary() {
  const { diary, films } = useStore();
  const years = [...new Set(diary.map((e) => e.date.slice(0, 4)))].sort().reverse();
  const [year, setYear] = useKept('year', '');
  const list = diary
    .filter((e) => !year || e.date.startsWith(year))
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));

  if (!diary.length)
    return (
      <p className="empty">
        {t('The diary is blank. Open a film and click “Log to diary”.')}
      </p>
    );

  const byMonth = [];
  for (const e of list) {
    const k = e.date.slice(0, 7);
    if (byMonth.at(-1)?.k !== k) byMonth.push({ k, items: [] });
    byMonth.at(-1).items.push(e);
  }

  return (
    <>
      {years.length > 1 && (
        <div className="grid-toolbar">
          <label>
            <span className="typed small">{t('Year')}</span>
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">{t('All')}</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="diary">
        {byMonth.map(({ k, items }) => (
          <section className="diary-month" key={k}>
            <h3 className="diary-month-head">
              <span>{monthName(Number(k.slice(5, 7)))}</span> <span className="typed">{k.slice(0, 4)}</span>
            </h3>
            <ol className="diary-list">
              {items.map((e) => {
                const f = films[e.filmId];
                if (!f) return null;
                return (
                  <li key={e.id} className="diary-row">
                    <span className="diary-day">{Number(e.date.slice(8, 10))}</span>
                    <Link to={`/film/${f.id}`} className="diary-thumb">
                      <Poster path={f.poster_path} title={f.title} size="w92" />
                    </Link>
                    <div className="diary-info">
                      <Link to={`/film/${f.id}`} className="diary-title">
                        {f.title}
                      </Link>
                      <span className="typed small">{yearOf(f.release_date)}</span>
                      {e.review && <p className="diary-review">{e.review}</p>}
                    </div>
                    <div className="diary-marks">
                      {e.rating != null && <span className="card-stars">{formatStars(e.rating)}</span>}
                      {f.favorite && <span>{t('♥ Favorite')}</span>}
                      {e.rewatch && <span>{t('Rewatch')}</span>}
                      {e.review && <span>{t('Review')}</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

function Bars({ data, max, format = (v) => v }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar-row" key={d.k}>
          <span className="bar-label">{d.label ?? d.k}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(d.v / m) * 100}%` }} />
          </span>
          <span className="bar-val typed">{format(d.v)}</span>
        </div>
      ))}
    </div>
  );
}

function Stats() {
  const { films, diary } = useStore();
  const watched = Object.values(films).filter((f) => f.watched);
  if (!watched.length) return <p className="empty">{t('Stats show up after your first watched films.')}</p>;

  const thisYear = String(new Date().getFullYear());
  const yearViews = diary.filter((e) => e.date.startsWith(thisYear)).length;
  const minutes = watched.reduce((s, f) => s + (f.runtime || 0), 0);
  const withRuntime = watched.filter((f) => f.runtime).length;
  const rated = watched.filter((f) => f.rating != null);
  const avg = rated.length ? rated.reduce((s, f) => s + f.rating, 0) / rated.length : null;

  const hist = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({ k: r, label: formatStars(r), v: rated.filter((f) => f.rating === r).length }));

  const genreCount = {};
  for (const f of watched) for (const g of f.genre_ids || []) if (GENRES[g]) genreCount[g] = (genreCount[g] || 0) + 1;
  const genres = Object.entries(genreCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([g, v]) => ({ k: g, label: genreLabel(g), v }));

  const decadeCount = {};
  for (const f of watched) {
    const y = parseInt(f.release_date, 10);
    if (y) decadeCount[Math.floor(y / 10) * 10] = (decadeCount[Math.floor(y / 10) * 10] || 0) + 1;
  }
  const decades = Object.entries(decadeCount)
    .sort((a, b) => a[0] - b[0])
    .map(([d, v]) => ({ k: d, label: t('{d}s', { d }), v }));

  const perYear = {};
  for (const e of diary) perYear[e.date.slice(0, 4)] = (perYear[e.date.slice(0, 4)] || 0) + 1;
  for (const f of watched)
    if (!diary.some((e) => e.filmId === f.id) && f.watchedAt) {
      const y = isoFromTs(f.watchedAt).slice(0, 4);
      perYear[y] = (perYear[y] || 0) + 1;
    }
  const years = Object.entries(perYear)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 8)
    .map(([y, v]) => ({ k: y, v }));

  return (
    <div className="stats">
      <div className="stat-cards">
        <div className="stat">
          <span className="stat-num">{watched.length}</span>
          <span className="typed small">{tn(watched.length, 'film watched', 'films watched')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{yearViews}</span>
          <span className="typed small">{t('screenings in {year}', { year: thisYear })}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{Math.round(minutes / 60)}</span>
          <span className="typed small">{t('hours on screen')}{withRuntime < watched.length ? '*' : ''}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{avg ? avg.toFixed(1) : '–'}</span>
          <span className="typed small">{t('average rating')}</span>
        </div>
      </div>
      {withRuntime < watched.length && (
        <p className="meta">
          {t('* Runtime known for {n} of {total} films (open a film’s page to fill it in). Total: {time}.', { n: withRuntime, total: watched.length, time: formatRuntime(minutes) })}
        </p>
      )}

      <div className="stat-panels">
        {rated.length > 0 && (
          <section className="panel">
            <h3 className="panel-title">{t('Rating distribution')}</h3>
            <Bars data={hist} />
          </section>
        )}
        {genres.length > 0 && (
          <section className="panel">
            <h3 className="panel-title">{t('Top genres')}</h3>
            <Bars data={genres} />
          </section>
        )}
        {decades.length > 0 && (
          <section className="panel">
            <h3 className="panel-title">{t('By release decade')}</h3>
            <Bars data={decades} />
          </section>
        )}
        {years.length > 0 && (
          <section className="panel">
            <h3 className="panel-title">{t('Screenings per year')}</h3>
            <Bars data={years} />
          </section>
        )}
      </div>
    </div>
  );
}
