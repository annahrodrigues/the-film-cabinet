import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ErrorNote, FilmGrid, FilmSection, metaLine, WatchlistButton } from '../components/FilmCard';
import { ExplorePanel } from '../components/Panels';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate, formatStars, shuffle } from '../lib/utils';
import { joinList, t } from '../lib/i18n';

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
    return out;
  }, [seedKey]);

  const unseen = (list) => list?.filter((f) => !films[f.id]?.watched);
  const trendingList = trending.data?.results || [];
  const featured = trendingList.find((f) => f.backdrop_path && !films[f.id]?.watched) || trendingList[0];
  const more = trendingList.filter((f) => f.id !== featured?.id);

  // latest diary entries, one per film
  const recent = useMemo(() => {
    const seen = new Set();
    return [...diary]
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))
      .filter((e) => films[e.filmId] && !seen.has(e.filmId) && seen.add(e.filmId))
      .slice(0, 4);
  }, [diary, films]);
  const recentFilms = recent.map((e) => ({ ...films[e.filmId], _entry: e }));
  const watchlist = useMemo(() => shuffle(Object.values(films).filter((f) => f.watchlist)), [films]);

  return (
    <div className="home">
      {trending.error && <ErrorNote error={trending.error} />}
      {featured && (
        <section className="feature" aria-labelledby="feature-title">
          <p className="kicker">{t('Featured')}</p>
          <Link to={`/film/${featured.id}`} className="feature-img" tabIndex={-1} aria-hidden="true">
            {featured.backdrop_path ? <img src={img(featured.backdrop_path, 'w780')} alt="" /> : <span className="poster-blank" />}
          </Link>
          <div className="feature-text">
            <h1 className="feature-title" id="feature-title">
              <Link to={`/film/${featured.id}`}>{featured.title}</Link>
            </h1>
            <p className="meta strong">{metaLine(featured)}</p>
            <p className="feature-overview">{featured.overview}</p>
            <WatchlistButton film={featured} className="feature-btn" />
          </div>
        </section>
      )}

      <ExplorePanel className="only-mobile" id="explore-home" />

      <FilmSection title={t('More to discover')} films={more} loading={trending.loading} more="/discover" />

      {recentFilms.length > 0 && (
        <section className="section">
          <header className="section-head">
            <h2 className="section-title">{t('From your diary')}</h2>
            <Link to="/cabinet">{t('See diary')}</Link>
          </header>
          <FilmGrid
            films={recentFilms}
            captionFor={(f) => `${t('Logged {date}', { date: formatDate(f._entry.date, { short: true }) })}${f._entry.rating != null ? ` · ${formatStars(f._entry.rating)}` : ''}`}
          />
        </section>
      )}

      {seeds.length > 0 && (
        <FilmSection
          title={t('For you')}
          subtitle={t('Because you liked {titles}', { titles: joinList(seeds.map((s) => s.title)) })}
          films={forYou.data}
          loading={forYou.loading}
          error={forYou.error}
        />
      )}

      <FilmSection
        title={t('Now in theaters')}
        subtitle={t('Playing in cinemas in Brazil')}
        films={nowPlaying.data?.results}
        loading={nowPlaying.loading}
        error={nowPlaying.error}
      />

      {watchlist.length > 0 && <FilmSection title={t('Waiting on your watchlist')} films={watchlist} limit={4} more="/cabinet?tab=watchlist" />}

      <FilmSection
        title={t('From the archive')}
        subtitle={t('Classics from before 1980')}
        films={unseen(classics.data?.results)}
        loading={classics.loading}
        error={classics.error}
        more="/discover?decade=classics&sort=vote_count.desc"
      />

      {!seeds.length && (
        <p className="hint meta">{t('Tip: favorite or give 4 stars or more to a few films and a “For you” section will appear here.')}</p>
      )}
    </div>
  );
}
