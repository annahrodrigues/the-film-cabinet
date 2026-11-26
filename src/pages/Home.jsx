import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FilmRow, SectionTitle, Poster } from '../components/FilmCard';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate, formatStars, shuffle, yearOf } from '../lib/utils';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Late-night screening';
  if (h < 12) return 'Morning matinee';
  if (h < 18) return 'Afternoon matinee';
  return 'Evening show';
}

export default function Home() {
  const { films, diary } = useStore();

  const trending = useAsync(() => api.trending(), []);
  const nowPlaying = useAsync(() => api.nowPlaying(), []);
  const classicsPage = useMemo(() => 1 + Math.floor(Math.random() * 6), []);
  const classics = useAsync(
    () => api.discover({ sort_by: 'vote_count.desc', 'primary_release_date.lte': '1979-12-31', 'vote_count.gte': 300, page: classicsPage }),
    [classicsPage],
  );

  // Seeds for "For you": favorites and high ratings
  const seeds = useMemo(() => {
    const pool = Object.values(films).filter((f) => f.favorite || f.rating >= 4);
    return shuffle(pool).slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const seedKey = seeds.map((s) => s.id).join(',');
  const forYou = useAsync(async () => {
    if (!seeds.length) return [];
    const lists = await Promise.all(seeds.map((s) => api.recommendations(s.id).then((r) => r.results || []).catch(() => [])));
    const seen = new Set(seeds.map((s) => s.id));
    const out = [];
    for (let i = 0; i < 20; i++) {
      for (const l of lists) {
        const f = l[i];
        if (f && !seen.has(f.id) && !films[f.id]?.watched) {
          seen.add(f.id);
          out.push(f);
        }
      }
    }
    return out.slice(0, 24);
  }, [seedKey]);

  const unseen = (list) => list?.filter((f) => !films[f.id]?.watched);
  const featured = trending.data?.results?.find((f) => f.backdrop_path && !films[f.id]?.watched) || trending.data?.results?.[0];

  const recent = [...diary].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)).slice(0, 8);
  const watchlist = useMemo(() => shuffle(Object.values(films).filter((f) => f.watchlist)).slice(0, 16), [films]);

  return (
    <div className="home">
      <section className="hero">
        <p className="kicker">{greeting()}</p>
        <h1 className="hero-title">What’s on the projector today?</h1>
        <p className="hero-date typed">
          {new Date()
            .toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            .replace(/^./, (c) => c.toUpperCase())}
        </p>
      </section>

      {featured && (
        <Link to={`/film/${featured.id}`} className="feature">
          <div className="feature-img" style={{ backgroundImage: `url(${img(featured.backdrop_path, 'w1280')})` }} />
          <div className="feature-body">
            <span className="feature-tag">Featured this week</span>
            <h2>{featured.title}</h2>
            <p className="typed">{yearOf(featured.release_date)}</p>
            <p className="feature-overview">{featured.overview}</p>
            <span className="btn light">See the film</span>
          </div>
        </Link>
      )}

      {recent.length > 0 && (
        <section className="row-section">
          <SectionTitle title="Latest diary entries" more="/cabinet?tab=diary" />
          <div className="film-row">
            {recent.map((e) => {
              const f = films[e.filmId];
              if (!f) return null;
              return (
                <Link to={`/film/${f.id}`} className="film-card diary-mini" key={e.id}>
                  <div className="film-card-frame">
                    <Poster path={f.poster_path} title={f.title} />
                  </div>
                  <span className="card-sub">
                    <span className="card-stars">{formatStars(e.rating)}</span>
                    <span className="typed small">{formatDate(e.date, { short: true })}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {seeds.length > 0 && (
        <FilmRow
          title="For you"
          subtitle={`Because you liked ${seeds.map((s) => s.title).join(', ').replace(/, ([^,]*)$/, ' and $1')}`}
          films={forYou.data}
          loading={forYou.loading}
          error={forYou.error}
        />
      )}

      <FilmRow title="Trending this week" films={trending.data?.results} loading={trending.loading} error={trending.error} more="/discover" />

      <FilmRow
        title="Now in theaters"
        subtitle="Playing in cinemas in Brazil"
        films={nowPlaying.data?.results}
        loading={nowPlaying.loading}
        error={nowPlaying.error}
      />

      {watchlist.length > 0 && (
        <FilmRow title="Waiting on your watchlist" films={watchlist} more="/cabinet?tab=watchlist" />
      )}

      <FilmRow
        title="From the archive vaults"
        subtitle="Pre-1980 classics to discover"
        films={unseen(classics.data?.results)}
        loading={classics.loading}
        error={classics.error}
        more="/discover?decade=classics&sort=vote_count.desc"
      />

      {!seeds.length && (
        <p className="hint">
          Tip: favorite ♥ or give 4+ stars to a few films and this page will start bringing recommendations made for you.
        </p>
      )}
    </div>
  );
}
