import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorNote, FilmGrid, Loading } from '../components/FilmCard';
import { useStore } from '../lib/store';
import { api, img, useAsync } from '../lib/tmdb';
import { formatDate } from '../lib/utils';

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
  const { films } = useStore();
  const { data, loading, error } = useAsync(() => api.person(id), [id]);
  const en = useAsync(() => (data && !data.biography ? api.personEn(id) : null), [data]);
  const [tab, setTab] = useState(null);
  const [bioOpen, setBioOpen] = useState(false);

  useEffect(() => {
    setTab(null);
    setBioOpen(false);
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return null;

  const credits = data.movie_credits || {};
  const groups = {
    acting: dedupe(credits.cast || []).sort(byDate),
    directing: dedupe((credits.crew || []).filter((c) => c.job === 'Director')).sort(byDate),
    crew: dedupe((credits.crew || []).filter((c) => c.job !== 'Director')).sort(byDate),
  };
  const labels = { acting: 'Atuação', directing: 'Direção', crew: 'Outras funções' };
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
          <h1>{data.name}</h1>
          <p className="typed small">
            {data.birthday && `Nasceu em ${formatDate(data.birthday)}`}
            {data.place_of_birth && ` · ${data.place_of_birth}`}
            {data.deathday && ` · Faleceu em ${formatDate(data.deathday)}`}
          </p>
          {bio && (
            <div className={`bio ${bioOpen ? 'open' : ''}`}>
              {bio.split('\n').filter(Boolean).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {bio && bio.length > 600 && (
            <button className="link-btn" onClick={() => setBioOpen((v) => !v)}>
              {bioOpen ? 'recolher' : 'ler biografia completa'}
            </button>
          )}
        </div>
      </header>

      <div className="tabs">
        {Object.entries(groups).map(([k, g]) =>
          g.length ? (
            <button key={k} className={current === k ? 'active' : ''} onClick={() => setTab(k)}>
              {labels[k]} <span className="count">{g.length}</span>
            </button>
          ) : null,
        )}
      </div>
      <p className="progress-note typed">
        Você viu {seen} de {list.length}
        <span className="progress-bar">
          <span style={{ width: `${list.length ? (seen / list.length) * 100 : 0}%` }} />
        </span>
      </p>
      <FilmGrid films={list} captionFor={(m) => m._roles.slice(0, 2).join(' / ')} />
    </div>
  );
}
