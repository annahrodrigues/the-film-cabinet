import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { img } from '../lib/tmdb';
import { formatStars, yearOf } from '../lib/utils';
import Icon from './Icon';

export function Poster({ path, title, size = 'w342', className = '' }) {
  const src = img(path, size);
  return (
    <div className={`poster ${className}`}>
      {src ? (
        <img src={src} alt={title} loading="lazy" />
      ) : (
        <div className="poster-blank">
          <span>{title}</span>
        </div>
      )}
    </div>
  );
}

/** Poster with quick actions (watched / watchlist / favorite). */
export default function FilmCard({ film, caption, showTitle = true, quick = true }) {
  const store = useStore();
  const s = store.films[film.id];
  const title = film.title ?? film.name;
  return (
    <div className="film-card">
      <div className="film-card-frame">
        <Link to={`/film/${film.id}`} className="poster-link" title={`${title}${film.release_date ? ` (${yearOf(film.release_date)})` : ''}`}>
          <Poster path={film.poster_path} title={title} />
        </Link>
        {s && (s.watched || s.favorite || s.watchlist) && (
          <div className="badges" aria-hidden>
            {s.watched && <span className="badge watched"><Icon name="eye" size={12} /></span>}
            {s.watchlist && <span className="badge watchlist"><Icon name="clock" size={12} /></span>}
            {s.favorite && <span className="badge fav"><Icon name="heart" size={12} filled /></span>}
          </div>
        )}
        {quick && (
          <div className="quick">
            <button className={s?.watched ? 'on watched' : ''} onClick={() => store.toggleWatched(film)} title={s?.watched ? 'Unmark as watched' : 'Mark as watched'}>
              <Icon name="eye" size={16} />
            </button>
            <button className={s?.watchlist ? 'on watchlist' : ''} onClick={() => store.toggleWatchlist(film)} title={s?.watchlist ? 'Remove from watchlist' : 'Add to watchlist'}>
              <Icon name="clock" size={16} />
            </button>
            <button className={s?.favorite ? 'on fav' : ''} onClick={() => store.toggleFavorite(film)} title={s?.favorite ? 'Remove from favorites' : 'Add to favorites'}>
              <Icon name="heart" size={16} filled={!!s?.favorite} />
            </button>
          </div>
        )}
      </div>
      {showTitle && (
        <div className="card-meta">
          <Link to={`/film/${film.id}`} className="card-title">
            {title}
          </Link>
          <span className="card-sub">
            {yearOf(film.release_date)}
            {s?.rating != null && <span className="card-stars">{formatStars(s.rating)}</span>}
          </span>
          {caption && <span className="card-caption">{caption}</span>}
        </div>
      )}
    </div>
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

export function FilmRow({ title, subtitle, films, loading, error, more, empty }) {
  return (
    <section className="row-section">
      <SectionTitle title={title} subtitle={subtitle} more={more} />
      {error ? (
        <ErrorNote error={error} />
      ) : loading && !films?.length ? (
        <div className="film-row">{Array.from({ length: 8 }, (_, i) => <div className="film-card skeleton" key={i}><div className="poster" /></div>)}</div>
      ) : films?.length ? (
        <div className="film-row">
          {films.map((f) => (
            <FilmCard key={f.id} film={f} />
          ))}
        </div>
      ) : (
        <p className="empty">{empty || 'Nothing here yet.'}</p>
      )}
    </section>
  );
}

export function SectionTitle({ title, subtitle, more }) {
  return (
    <header className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="section-sub">{subtitle}</p>}
      </div>
      {more && (
        <Link to={more} className="more-link">
          see more <Icon name="arrow" size={14} />
        </Link>
      )}
    </header>
  );
}

export function ErrorNote({ error }) {
  return <p className="error-note">⚠ {error?.message || 'Something went wrong.'}</p>;
}

export function Loading({ label = 'Rewinding the reel…' }) {
  return (
    <div className="loading">
      <span className="reel" aria-hidden />
      <span>{label}</span>
    </div>
  );
}
