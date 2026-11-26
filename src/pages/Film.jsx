import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorNote, FilmRow, Loading, Poster } from '../components/FilmCard';
import Icon from '../components/Icon';
import LogModal from '../components/LogModal';
import Modal from '../components/Modal';
import StarRating from '../components/StarRating';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate, formatNumber, formatRuntime, pickMeta, yearOf } from '../lib/utils';

const CREW_ROLES = [
  { label: 'Direção', match: (c) => c.job === 'Director' },
  { label: 'Roteiro', match: (c) => ['Screenplay', 'Writer', 'Story'].includes(c.job) },
  { label: 'Obra original', match: (c) => ['Novel', 'Author', 'Original Story', 'Book'].includes(c.job) },
  { label: 'Fotografia', match: (c) => c.job === 'Director of Photography' },
  { label: 'Montagem', match: (c) => c.job === 'Editor' },
  { label: 'Trilha sonora', match: (c) => c.job === 'Original Music Composer' || c.job === 'Music' },
  { label: 'Produção', match: (c) => c.job === 'Producer' },
];

const uniqBy = (arr, k) => {
  const s = new Set();
  return arr.filter((x) => (s.has(x[k]) ? false : (s.add(x[k]), true)));
};

export default function Film() {
  const { id } = useParams();
  const store = useStore();
  const { data, loading, error } = useAsync(() => api.movie(id), [id]);
  const fallback = useAsync(() => (data && !data.overview ? api.movieEn(id) : null), [data]);
  const [logging, setLogging] = useState(null); // null | 'new' | entry
  const [trailer, setTrailer] = useState(false);
  const [castAll, setCastAll] = useState(false);

  const saved = store.films[id];

  // atualiza metadados guardados (ex.: duração, gêneros) quando abrimos a ficha
  useEffect(() => {
    if (data && saved && (!saved.runtime || !saved.genre_ids)) store.refreshMeta(data);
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
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.iso_639_1 === 'pt') ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube');
  const br = data['watch/providers']?.results?.BR;
  const cert = data.release_dates?.results?.find((r) => r.iso_3166_1 === 'BR')?.release_dates?.find((d) => d.certification)?.certification;
  const overview = data.overview || fallback.data?.overview;
  const entries = store.diary.filter((e) => e.filmId === Number(id)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const recs = data.recommendations?.results || [];

  return (
    <article className={`film ${data.backdrop_path ? 'has-backdrop' : ''}`}>
      {data.backdrop_path && <div className="backdrop" style={{ backgroundImage: `url(${img(data.backdrop_path, 'w1280')})` }} />}

      <div className="film-layout">
        <aside className="film-side">
          <Poster path={data.poster_path} title={data.title} size="w500" className="big" />

          <div className="ticket">
            <div className="ticket-actions">
              <button className={`act ${saved?.watched ? 'on watched' : ''}`} onClick={() => store.toggleWatched(meta)} aria-pressed={!!saved?.watched}>
                <Icon name="eye" size={24} />
                <span>{saved?.watched ? 'Visto' : 'Marcar visto'}</span>
              </button>
              <button className={`act ${saved?.watchlist ? 'on watchlist' : ''}`} onClick={() => store.toggleWatchlist(meta)} aria-pressed={!!saved?.watchlist}>
                <Icon name="clock" size={24} />
                <span>{saved?.watchlist ? 'Na lista' : 'Quero ver'}</span>
              </button>
              <button className={`act ${saved?.favorite ? 'on fav' : ''}`} onClick={() => store.toggleFavorite(meta)} aria-pressed={!!saved?.favorite}>
                <Icon name="heart" size={24} filled={!!saved?.favorite} />
                <span>{saved?.favorite ? 'Favorito' : 'Favoritar'}</span>
              </button>
            </div>
            <div className="ticket-rating">
              <span className="typed small">{saved?.rating != null ? 'Sua nota' : 'Avaliar'}</span>
              <StarRating value={saved?.rating ?? null} onChange={(r) => store.setRating(meta, r)} size={32} />
            </div>
            <button className="btn primary block" onClick={() => setLogging('new')}>
              <Icon name="book" size={16} /> Registrar no diário
            </button>
            {video && (
              <button className="btn block" onClick={() => setTrailer(true)}>
                <Icon name="play" size={14} /> Assistir ao trailer
              </button>
            )}
          </div>

          {br && (br.flatrate || br.rent || br.buy) && (
            <div className="providers">
              <h4 className="mini-title">Onde assistir</h4>
              {[
                ['flatrate', 'Streaming'],
                ['rent', 'Aluguel'],
                ['buy', 'Compra'],
              ].map(([k, label]) =>
                br[k]?.length ? (
                  <div className="prov-group" key={k}>
                    <span className="typed small">{label}</span>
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
              <p className="fine">Disponibilidade no Brasil via JustWatch.</p>
            </div>
          )}
        </aside>

        <div className="film-main">
          <header className="film-head">
            <h1>{data.title}</h1>
            {data.original_title && data.original_title !== data.title && <p className="original">{data.original_title}</p>}
            <p className="film-facts typed">
              <span>{yearOf(data.release_date)}</span>
              {directors.length > 0 && (
                <span>
                  dirigido por{' '}
                  {directors.map((d, i) => (
                    <span key={d.id}>
                      {i > 0 && ', '}
                      <Link to={`/pessoa/${d.id}`}>{d.name}</Link>
                    </span>
                  ))}
                </span>
              )}
              {data.runtime > 0 && <span>{formatRuntime(data.runtime)}</span>}
              {cert && <span className="cert">{cert}</span>}
            </p>
            {data.genres?.length > 0 && (
              <p className="genres">
                {data.genres.map((g) => (
                  <Link key={g.id} to={`/descobrir?genero=${g.id}`} className="genre-tag">
                    {g.name}
                  </Link>
                ))}
              </p>
            )}
          </header>

          {data.tagline && <blockquote className="tagline">“{data.tagline}”</blockquote>}
          {overview && <p className="overview">{overview}</p>}

          <div className="score">
            <span className="score-num">{data.vote_average ? data.vote_average.toFixed(1).replace('.', ',') : '–'}</span>
            <span className="typed small">
              média TMDB
              <br />
              {formatNumber(data.vote_count || 0)} votos
            </span>
          </div>

          {entries.length > 0 && (
            <section className="your-entries">
              <h3 className="mini-title">Seu diário com este filme</h3>
              {entries.map((e) => (
                <div className="entry-card" key={e.id}>
                  <div className="entry-head">
                    <span className="typed">{formatDate(e.date)}</span>
                    {e.rating != null && <StarRating value={e.rating} readOnly size={16} />}
                    {e.rewatch && (
                      <span className="rewatch" title="Revisão">
                        <Icon name="repeat" size={14} /> revisão
                      </span>
                    )}
                    <span className="spacer" />
                    <button className="icon-btn" title="Editar" onClick={() => setLogging(e)}>
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      className="icon-btn"
                      title="Apagar"
                      onClick={() => window.confirm('Apagar este registro do diário?') && store.deleteEntry(e.id)}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                  {e.review && <p className="entry-review">{e.review}</p>}
                </div>
              ))}
            </section>
          )}

          {cast.length > 0 && (
            <section>
              <h3 className="mini-title">Elenco</h3>
              <div className="cast">
                {(castAll ? cast : cast.slice(0, 12)).map((c) => (
                  <Link to={`/pessoa/${c.id}`} key={c.credit_id} className="cast-item">
                    {c.profile_path ? <img src={img(c.profile_path, 'w185')} alt="" loading="lazy" /> : <span className="avatar-blank">{c.name[0]}</span>}
                    <strong>{c.name}</strong>
                    {c.character && <small>{c.character}</small>}
                  </Link>
                ))}
              </div>
              {cast.length > 12 && (
                <button className="link-btn" onClick={() => setCastAll((v) => !v)}>
                  {castAll ? 'mostrar menos' : `ver elenco completo (${cast.length})`}
                </button>
              )}
            </section>
          )}

          {crew.length > 0 && (
            <section>
              <h3 className="mini-title">Equipe</h3>
              <dl className="crew">
                {crew.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>
                      {r.people.map((p, i) => (
                        <span key={p.id}>
                          {i > 0 && ', '}
                          <Link to={`/pessoa/${p.id}`}>{p.name}</Link>
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>

      {recs.length > 0 && <FilmRow title="Se você gostou deste…" films={recs} />}

      {logging && <LogModal film={meta} entry={logging === 'new' ? null : logging} onClose={() => setLogging(null)} />}
      {trailer && video && (
        <Modal title={`Trailer — ${data.title}`} onClose={() => setTrailer(false)} className="video-modal">
          <div className="video-wrap">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1`}
              title="Trailer"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </Modal>
      )}
    </article>
  );
}
