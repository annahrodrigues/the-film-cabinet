import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorNote, FilmSection, Loading, Poster, WatchlistButton } from '../components/FilmCard';
import Icon from '../components/Icon';
import LogModal from '../components/LogModal';
import Modal from '../components/Modal';
import StarRating from '../components/StarRating';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate, formatNumber, formatRuntime, pickMeta, yearOf } from '../lib/utils';
import { getLang, t } from '../lib/i18n';
import { useKept } from '../lib/history';

const CREW_ROLES = [
  { label: 'Director', match: (c) => c.job === 'Director' },
  { label: 'Writer', match: (c) => ['Screenplay', 'Writer', 'Story'].includes(c.job) },
  { label: 'Source material', match: (c) => ['Novel', 'Author', 'Original Story', 'Book'].includes(c.job) },
  { label: 'Cinematography', match: (c) => c.job === 'Director of Photography' },
  { label: 'Editor', match: (c) => c.job === 'Editor' },
  { label: 'Music', match: (c) => c.job === 'Original Music Composer' || c.job === 'Music' },
  { label: 'Producer', match: (c) => c.job === 'Producer' },
];

const uniqBy = (arr, k) => {
  const s = new Set();
  return arr.filter((x) => (s.has(x[k]) ? false : (s.add(x[k]), true)));
};

export default function Film() {
  const { id } = useParams();
  const store = useStore();
  const { data, loading, error } = useAsync(() => api.movie(id), [id]);
  // Portuguese synopses are sometimes missing on TMDB: fall back to English
  const fallback = useAsync(() => (data && !data.overview && getLang() === 'pt' ? api.movieEn(id) : null), [data]);
  const [logging, setLogging] = useState(null); // null | 'new' | entry
  const [trailer, setTrailer] = useState(false);
  const [castAll, setCastAll] = useKept('castAll', false);

  const saved = store.films[id];

  // refresh stored metadata (e.g. runtime, genres) when the page opens
  useEffect(() => {
    if (data && saved && (!saved.runtime || !saved.genre_ids || !saved.directors)) store.refreshMeta(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return null;

  const meta = pickMeta(data);
  const directors = data.credits?.crew?.filter((c) => c.job === 'Director') || [];
  const cast = data.credits?.cast || [];
  const crew = CREW_ROLES.map((r) => ({ ...r, people: uniqBy(data.credits?.crew?.filter(r.match) || [], 'id').slice(0, 4) })).filter(
    (r) => r.people.length,
  );
  const videos = data.videos?.results || [];
  const video =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.iso_639_1 === (getLang() === 'pt' ? 'pt' : 'en')) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube');
  const br = data['watch/providers']?.results?.BR;
  const certFor = (cc) =>
    data.release_dates?.results?.find((r) => r.iso_3166_1 === cc)?.release_dates?.find((d) => d.certification)?.certification;
  const cert = certFor('US') || certFor('BR');
  const entries = store.diary.filter((e) => e.filmId === Number(id)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const recs = data.recommendations?.results || [];
  const facts = [yearOf(data.release_date), data.genres?.map((g) => g.name).slice(0, 3).join(', '), formatRuntime(data.runtime), cert]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="film-page">
      <section className="film-hero" aria-labelledby="film-title">
        <Poster path={data.poster_path} title={data.title} size="w500" className="film-poster" />
        <div className="film-info">
          <p className="kicker">{t('Film')}</p>
          <h1 className="page-title" id="film-title">
            {data.title}
          </h1>
          {data.original_title && data.original_title !== data.title && <p className="meta original">{data.original_title}</p>}
          <p className="meta strong">{facts}</p>
          {directors.length > 0 && (
            <p className="directed">
              {t('Directed by')}{' '}
              {directors.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ', '}
                  <Link to={`/person/${d.id}`}>{d.name}</Link>
                  {store.people[d.id] && (
                    <span className="fav-mark" title={t('One of your favorite directors')}>
                      {' '}
                      ♥<span className="sr-only"> {t('favorite director')}</span>
                    </span>
                  )}
                </span>
              ))}
            </p>
          )}
          {data.tagline && <p className="tagline">“{data.tagline}”</p>}
          {(data.overview || fallback.data?.overview) && <p className="overview">{data.overview || fallback.data.overview}</p>}

          <div className="actions">
            {!saved?.watched && <WatchlistButton film={meta} />}
            <button type="button" className={`btn ${saved?.watched ? 'saved' : ''}`} aria-pressed={!!saved?.watched} onClick={() => store.toggleWatched(meta)}>
              {saved?.watched ? t('✓ Watched') : t('Mark as watched')}
            </button>
            <button type="button" className={`btn ${saved?.favorite ? 'saved' : ''}`} aria-pressed={!!saved?.favorite} onClick={() => store.toggleFavorite(meta)}>
              {saved?.favorite ? t('♥ Favorite') : t('♡ Favorite')}
            </button>
          </div>

          <div className="rating-row">
            <span className="label">{saved?.rating != null ? t('Your rating') : t('Rate it')}</span>
            <StarRating value={saved?.rating ?? null} onChange={(r) => store.setRating(meta, r)} size={30} />
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={() => setLogging('new')}>
              {t('Log to diary')}
            </button>
            {video && (
              <button type="button" className="btn" onClick={() => setTrailer(true)}>
                {t('Watch trailer')}
              </button>
            )}
          </div>

          <p className="meta">
            {t('TMDB average {avg} · {votes} votes', { avg: data.vote_average ? data.vote_average.toFixed(1) : '–', votes: formatNumber(data.vote_count || 0) })}
          </p>
        </div>
      </section>

      {entries.length > 0 && (
        <section className="section">
          <h2 className="section-title">{t('Your diary for this film')}</h2>
          <ul className="entry-list">
            {entries.map((e) => (
              <li className="entry" key={e.id}>
                <div className="entry-head">
                  <span className="strong">{formatDate(e.date)}</span>
                  {e.rating != null && <StarRating value={e.rating} readOnly size={16} />}
                  {e.rewatch && <span className="meta">{t('Rewatch')}</span>}
                  <span className="spacer" />
                  <button type="button" className="icon-btn" aria-label={t('Edit entry from {date}', { date: formatDate(e.date) })} onClick={() => setLogging(e)}>
                    <Icon name="edit" size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={t('Delete entry from {date}', { date: formatDate(e.date) })}
                    onClick={() => window.confirm(t('Delete this diary entry?')) && store.deleteEntry(e.id)}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
                {e.review && <p className="entry-review">{e.review}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {cast.length > 0 && (
        <section className="section">
          <h2 className="section-title">{t('Cast')}</h2>
          <div className="cast">
            {(castAll ? cast : cast.slice(0, 12)).map((c) => (
              <div key={c.credit_id} className="cast-item">
                {c.profile_path ? <img src={img(c.profile_path, 'w185')} alt="" loading="lazy" /> : <span className="avatar-blank" aria-hidden="true">{c.name[0]}</span>}
                <Link to={`/person/${c.id}`}>{c.name}</Link>
                {c.character && <span className="meta">{c.character}</span>}
              </div>
            ))}
          </div>
          {cast.length > 12 && (
            <button type="button" className="btn more-btn" onClick={() => setCastAll((v) => !v)}>
              {castAll ? t('Show less') : t('Full cast ({n})', { n: cast.length })}
            </button>
          )}
        </section>
      )}

      {crew.length > 0 && (
        <section className="section">
          <h2 className="section-title">{t('Crew')}</h2>
          <dl className="crew">
            {crew.map((r) => (
              <div key={r.label}>
                <dt>{t(r.label)}</dt>
                <dd>
                  {r.people.map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      <Link to={`/person/${p.id}`}>{p.name}</Link>
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {br && (br.flatrate || br.rent || br.buy) && (
        <section className="section">
          <h2 className="section-title">{t('Where to watch')}</h2>
          {[
            ['flatrate', 'Streaming'],
            ['rent', 'Rent'],
            ['buy', 'Buy'],
          ].map(([k, label]) =>
            br[k]?.length ? (
              <div className="prov-group" key={k}>
                <span className="label">{t(label)}</span>
                <div className="prov-logos">
                  {br[k].slice(0, 8).map((p) => (
                    <a href={br.link} target="_blank" rel="noreferrer" key={p.provider_id} title={p.provider_name}>
                      <img src={img(p.logo_path, 'w92')} alt={p.provider_name} />
                    </a>
                  ))}
                </div>
              </div>
            ) : null,
          )}
          <p className="meta">{t('Availability in Brazil, via JustWatch.')}</p>
        </section>
      )}

      {recs.length > 0 && <FilmSection title={t('If you liked this…')} films={recs} />}

      {logging && <LogModal film={meta} entry={logging === 'new' ? null : logging} onClose={() => setLogging(null)} />}
      {trailer && video && (
        <Modal title={`Trailer — ${data.title}`} onClose={() => setTrailer(false)} className="video-modal">
          <div className="video-wrap">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1`}
              title={t('Trailer for {title}', { title: data.title })}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </Modal>
      )}
    </article>
  );
}
