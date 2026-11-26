import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorNote, FilmGrid, Loading } from '../components/FilmCard';
import { api, img, useAsync } from '../lib/tmdb';

export default function Search() {
  const [sp] = useSearchParams();
  const q = (sp.get('q') || '').trim();
  const [extra, setExtra] = useState({ list: [], page: 1, loading: false });

  const movies = useAsync(() => (q ? api.search(q) : null), [q]);
  const people = useAsync(() => (q ? api.searchPeople(q) : null), [q]);

  useEffect(() => setExtra({ list: [], page: 1, loading: false }), [q]);

  const more = async () => {
    setExtra((s) => ({ ...s, loading: true }));
    const r = await api.search(q, extra.page + 1).catch(() => null);
    setExtra((s) => ({ list: [...s.list, ...(r?.results || [])], page: s.page + 1, loading: false }));
  };

  const results = [...(movies.data?.results || []), ...extra.list];
  const total = movies.data?.total_pages || 1;
  const ppl = (people.data?.results || []).filter((p) => p.profile_path || p.known_for?.length).slice(0, 8);

  if (!q) return <p className="empty">Digite algo na busca lá em cima.</p>;

  return (
    <div>
      <header className="page-head">
        <p className="kicker">Consulta ao fichário</p>
        <h1>“{q}”</h1>
      </header>

      {ppl.length > 0 && (
        <section className="people-strip">
          <h3 className="mini-title">Pessoas</h3>
          <div className="people">
            {ppl.map((p) => (
              <Link to={`/pessoa/${p.id}`} key={p.id} className="person-chip">
                {p.profile_path ? <img src={img(p.profile_path, 'w92')} alt="" /> : <span className="avatar-blank">{p.name[0]}</span>}
                <span>
                  <strong>{p.name}</strong>
                  <small>{p.known_for_department === 'Directing' ? 'Direção' : p.known_for_department === 'Acting' ? 'Atuação' : p.known_for_department}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <h3 className="mini-title">Filmes</h3>
      {movies.error && <ErrorNote error={movies.error} />}
      {movies.loading ? <Loading label="Procurando nas gavetas…" /> : <FilmGrid films={results} empty="Nenhum filme encontrado." />}
      {!movies.loading && extra.page < total && (
        <div className="center">
          <button className="btn" onClick={more} disabled={extra.loading}>
            {extra.loading ? 'Carregando…' : 'Mais resultados'}
          </button>
        </div>
      )}
    </div>
  );
}
