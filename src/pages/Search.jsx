import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorNote, FilmListCard, Loading } from '../components/FilmCard';
import { api, img, useAsync } from '../lib/tmdb';
import { t } from '../lib/i18n';
import { useKept } from '../lib/history';

const DEPT = { Directing: 'Director', Acting: 'Actor', Writing: 'Writer', Camera: 'Cinematographer', Editing: 'Editor', Sound: 'Composer' };

export default function Search() {
  const [sp] = useSearchParams();
  const q = (sp.get('q') || '').trim();
  // further result pages, for this query only
  const [pages, setPages] = useKept('pages', { q, list: [], page: 1 });
  const extra = pages.q === q ? pages : { q, list: [], page: 1 };
  const [loadingMore, setLoadingMore] = useState(false);

  const movies = useAsync(() => (q ? api.search(q) : null), [q]);
  const people = useAsync(() => (q ? api.searchPeople(q) : null), [q]);

  const more = async () => {
    setLoadingMore(true);
    const r = await api.search(q, extra.page + 1).catch(() => null);
    setLoadingMore(false);
    if (r) setPages({ q, list: [...extra.list, ...r.results], page: extra.page + 1 });
  };

  const results = [...(movies.data?.results || []), ...extra.list];
  const total = movies.data?.total_pages || 1;
  const ppl = (people.data?.results || []).filter((p) => p.profile_path || p.known_for?.length).slice(0, 8);

  if (!q) return <p className="empty">{t('Type something in the search box above.')}</p>;

  return (
    <div>
      <header className="page-head">
        <p className="kicker">{t('Search')}</p>
        <h1 className="page-title">“{q}”</h1>
      </header>

      {ppl.length > 0 && (
        <section className="section">
          <h2 className="section-title">{t('People')}</h2>
          <ul className="people">
            {ppl.map((p) => (
              <li key={p.id} className="person-chip">
                {p.profile_path ? <img src={img(p.profile_path, 'w92')} alt="" /> : <span className="avatar-blank" aria-hidden="true">{p.name[0]}</span>}
                <span>
                  <Link to={`/person/${p.id}`}>{p.name}</Link>
                  <span className="meta">{t(DEPT[p.known_for_department] || p.known_for_department)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <h2 className="section-title">{t('Films')}</h2>
        {movies.error && <ErrorNote error={movies.error} />}
        {movies.loading ? (
          <Loading label={t('Searching the drawers…')} />
        ) : results.length ? (
          <div className="film-list">
            {results.map((f) => (
              <FilmListCard key={f.id} film={f} />
            ))}
          </div>
        ) : (
          <p className="empty">{t('No films found.')}</p>
        )}
        {!movies.loading && extra.page < total && (
          <div className="center">
            <button type="button" className="btn" onClick={more} disabled={loadingMore}>
              {loadingMore ? t('Loading…') : t('More results')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
