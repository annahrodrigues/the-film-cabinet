import { useParams } from 'react-router-dom';
import { ErrorNote, FilmGrid, Loading } from '../components/FilmCard';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate } from '../lib/utils';
import { getLang, t } from '../lib/i18n';
import { useKept } from '../lib/history';

const byDate = (a, b) => (b.release_date || '0000').localeCompare(a.release_date || '0000');

function dedupe(list) {
  const map = new Map();
  for (const m of list) {
    const cur = map.get(m.id);
    if (cur) cur._roles.push(m.character || m.job);
    else map.set(m.id, { ...m, _roles: [m.character || m.job].filter(Boolean) });
  }
  return [...map.values()];
}

export default function Person() {
  const { id } = useParams();
  const { films, people, toggleFavoritePerson } = useStore();
  const { data, loading, error } = useAsync(() => api.person(id), [id]);
  const en = useAsync(() => (data && !data.biography && getLang() === 'pt' ? api.personEn(id) : null), [data]);
  // belongs to one person: starts over when the page moves on to someone else
  const [view, setView] = useKept('view', { id });
  const { tab = null, bioOpen = false } = view.id === id ? view : {};
  const setTab = (k) => setView({ id, tab: k, bioOpen });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return null;

  const credits = data.movie_credits || {};
  const groups = {
    acting: dedupe(credits.cast || []).sort(byDate),
    directing: dedupe((credits.crew || []).filter((c) => c.job === 'Director')).sort(byDate),
    crew: dedupe((credits.crew || []).filter((c) => c.job !== 'Director')).sort(byDate),
  };
  const labels = { acting: t('Acting'), directing: t('Directing'), crew: t('Other roles') };
  const defaultTab = data.known_for_department === 'Directing' && groups.directing.length ? 'directing' : groups.acting.length ? 'acting' : 'crew';
  const current = tab || defaultTab;
  const list = groups[current];
  const seen = list.filter((m) => films[m.id]?.watched).length;
  const bio = data.biography || en.data?.biography;

  return (
    <div className="person">
      <header className="person-head">
        {data.profile_path ? <img src={img(data.profile_path, 'w300')} alt="" className="portrait" /> : <div className="portrait blank" />}
        <div>
          <p className="kicker">{labels[defaultTab]}</p>
          <h1 className="page-title">{data.name}</h1>
          <p className="meta">
            {data.birthday && t('Born {date}', { date: formatDate(data.birthday) })}
            {data.place_of_birth && ` · ${data.place_of_birth}`}
            {data.deathday && ` · ${t('Died {date}', { date: formatDate(data.deathday) })}`}
          </p>
          <div className="actions">
            <button
              type="button"
              className={`btn ${people[data.id] ? 'saved' : ''}`}
              aria-pressed={!!people[data.id]}
              onClick={() => toggleFavoritePerson(data)}
            >
              {people[data.id] ? '♥ ' : '♡ '}
              {data.known_for_department === 'Directing' ? t('Favorite director') : t('Favorite')}
            </button>
          </div>
          {bio && (
            <div className={`bio ${bioOpen ? 'open' : ''}`}>
              {bio.split('\n').filter(Boolean).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {bio && bio.length > 600 && (
            <button type="button" className="link-btn" onClick={() => setView({ id, tab, bioOpen: !bioOpen })}>
              {bioOpen ? t('show less') : t('read full biography')}
            </button>
          )}
        </div>
      </header>

      <div className="subnav" role="group" aria-label={t('Filmography')}>
        {Object.entries(groups).map(([k, g]) =>
          g.length ? (
            <button type="button" key={k} aria-pressed={current === k} onClick={() => setTab(k)}>
              {labels[k]} <span className="num">{g.length}</span>
            </button>
          ) : null,
        )}
      </div>
      <p className="progress-note meta">
        {t('You’ve seen {seen} of {n}', { seen, n: list.length })}
        <span className="progress-bar">
          <span style={{ width: `${list.length ? (seen / list.length) * 100 : 0}%` }} />
        </span>
      </p>
      <FilmGrid films={list} captionFor={(m) => m._roles.slice(0, 2).join(' / ')} />
    </div>
  );
}
