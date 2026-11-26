import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { img } from '../lib/tmdb';
import { formatStars, genreName, yearOf } from '../lib/utils';
import { t } from '../lib/i18n';

export function Poster({ path, title, size = 'w342', className = '' }) {
  const src = img(path, size);
  return (
    <div className={`poster ${className}`}>
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <div className="poster-blank">
          <span>{title}</span>
        </div>
      )}
    </div>
  );
}

export const metaLine = (film) => [yearOf(film.release_date), genreName(film)].filter(Boolean).join(' · ');

/** Status of a film in the cabinet, as text labels. */
export function StatusLabels({ id }) {
  const s = useStore().films[id];
  if (!s) return null;
  const parts = [];
  if (s.watched) parts.push(<span key="w" className="status-positive">{t('✓ Watched')}</span>);
  else if (s.watchlist) parts.push(<span key="l" className="status-positive">{t('On your list')}</span>);
  if (s.rating != null) parts.push(<span key="r" className="stars-text" aria-label={t('{n} stars', { n: s.rating })}>{formatStars(s.rating)}</span>);
  if (s.favorite) parts.push(<span key="f">{t('♥ Favorite')}</span>);
  if (!parts.length) return null;
  return <p className="status-line">{parts.flatMap((p, i) => (i ? [<span key={`d${i}`} aria-hidden="true"> · </span>, p] : [p]))}</p>;
}

/** The main "+ Watchlist" action, with labelled saved states. */
export function WatchlistButton({ film, variant = 'primary', className = '' }) {
  const store = useStore();
  const s = store.films[film.id];
  if (s?.watched)
    return (
      <span className={`btn saved static ${className}`} role="status">
        {t('✓ Watched')}
      </span>
    );
  if (s?.watchlist)
    return (
      <button type="button" className={`btn saved ${className}`} aria-pressed="true" title={t('Remove from watchlist')} onClick={() => store.toggleWatchlist(film)}>
        {t('On your list')}
      </button>
    );
  return (
    <button type="button" className={`btn ${variant === 'primary' ? 'primary' : ''} ${className}`} aria-pressed="false" onClick={() => store.toggleWatchlist(film)}>
      {t('+ Watchlist')}
    </button>
  );
}

/** Grid card: poster, underlined title, meta line and status. */
export default function FilmCard({ film, caption }) {
  const title = film.title ?? film.name;
  return (
    <article className="film-card">
      <Link to={`/film/${film.id}`} className="poster-link" tabIndex={-1} aria-hidden="true">
        <Poster path={film.poster_path} title={title} />
      </Link>
      <h3 className="card-title">
        <Link to={`/film/${film.id}`}>{title}</Link>
      </h3>
      <p className="meta">{metaLine(film)}</p>
      <StatusLabels id={film.id} />
      {caption && <p className="meta card-caption">{caption}</p>}
    </article>
  );
}

/** Horizontal card with the main action (search results, picks). */
export function FilmListCard({ film }) {
  const title = film.title ?? film.name;
  return (
    <article className="film-list-card">
      <Link to={`/film/${film.id}`} tabIndex={-1} aria-hidden="true">
        <Poster path={film.poster_path} title={title} size="w185" />
      </Link>
      <div>
        <h3 className="list-card-title">
          <Link to={`/film/${film.id}`}>{title}</Link>
        </h3>
        <p className="meta">{metaLine(film)}</p>
        <StatusLabels id={film.id} />
        <WatchlistButton film={film} variant="outline" />
      </div>
    </article>
  );
}

export function FilmGrid({ films, captionFor, empty }) {
  if (!films?.length) return empty ? <p className="empty">{empty}</p> : null;
  return (
    <div className="film-grid">
      {films.map((f) => (
        <FilmCard key={f.id} film={f} caption={captionFor?.(f)} />
      ))}
    </div>
  );
}

/** A titled section with a grid of films (used on Home, film pages…). */
export function FilmSection({ title, subtitle, films, loading, error, more, empty, limit = 8 }) {
  return (
    <section className="section">
      <SectionTitle title={title} subtitle={subtitle} more={more} />
      {error ? (
        <ErrorNote error={error} />
      ) : loading && !films?.length ? (
        <Loading />
      ) : (
        <FilmGrid films={films?.slice(0, limit)} empty={empty || t('Nothing here yet.')} />
      )}
    </section>
  );
}

export function SectionTitle({ title, subtitle, more }) {
  return (
    <header className="section-head">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="meta">{subtitle}</p>}
      </div>
      {more && <Link to={more}>{t('See more')}</Link>}
    </header>
  );
}

export function ErrorNote({ error }) {
  return (
    <p className="error-note" role="alert">
      {error?.message ? t(error.message) : t('Something went wrong.')}
    </p>
  );
}

export function Loading({ label }) {
  return (
    <p className="loading" role="status">
      {label ?? t('Loading…')}
    </p>
  );
}
