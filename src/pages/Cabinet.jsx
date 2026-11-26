import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FilmGrid, Poster } from '../components/FilmCard';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import StarRating from '../components/StarRating';
import { useStore } from '../lib/store';
import { GENRES, formatRuntime, formatStars, isoFromTs, monthName, shuffle, yearOf } from '../lib/utils';

const TABS = [
  { k: 'diario', label: 'Diário' },
  { k: 'vistos', label: 'Vistos' },
  { k: 'quero-ver', label: 'Quero ver' },
  { k: 'favoritos', label: 'Favoritos' },
  { k: 'avaliacoes', label: 'Avaliações' },
  { k: 'estatisticas', label: 'Estatísticas' },
];

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const SORTS = {
  recent: { label: 'Mais recentes', fn: (key) => (a, b) => (b[key] || 0) - (a[key] || 0) },
  title: { label: 'Título (A–Z)', fn: () => (a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR') },
  newest: { label: 'Lançamento (novos)', fn: () => (a, b) => (b.release_date || '').localeCompare(a.release_date || '') },
  oldest: { label: 'Lançamento (antigos)', fn: () => (a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999') },
  rating: { label: 'Sua nota', fn: () => (a, b) => (b.rating ?? -1) - (a.rating ?? -1) },
};

export default function Cabinet() {
  const store = useStore();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('aba') || 'diario';
  const all = Object.values(store.films);
  const watched = all.filter((f) => f.watched);
  const watchlist = all.filter((f) => f.watchlist);
  const favorites = all.filter((f) => f.favorite);
  const rated = all.filter((f) => f.rating != null);
  const counts = { diario: store.diary.length, vistos: watched.length, 'quero-ver': watchlist.length, favoritos: favorites.length, avaliacoes: rated.length };

  return (
    <div className="cabinet">
      <header className="page-head">
        <p className="kicker">Arquivo pessoal</p>
        <h1>Meu Gabinete</h1>
        <p className="lede typed">
          {plural(watched.length, 'visto', 'vistos')} · {watchlist.length} na lista · {plural(favorites.length, 'favorito', 'favoritos')} ·{' '}
          {plural(store.diary.length, 'registro', 'registros')}
        </p>
      </header>

      <div className="tabs drawer-tabs">
        {TABS.map((t) => (
          <button key={t.k} className={tab === t.k ? 'active' : ''} onClick={() => setSp(t.k === 'diario' ? {} : { aba: t.k })}>
            {t.label}
            {counts[t.k] != null && <span className="count">{counts[t.k]}</span>}
          </button>
        ))}
      </div>

      {tab === 'diario' && <Diary />}
      {tab === 'vistos' && <SortedGrid films={watched} recentKey="watchedAt" empty="Nenhum filme marcado como visto ainda." />}
      {tab === 'quero-ver' && <Watchlist films={watchlist} />}
      {tab === 'favoritos' && <SortedGrid films={favorites} recentKey="updatedAt" empty="Nenhum favorito ainda — toque no ♥ de um filme." />}
      {tab === 'avaliacoes' && <Ratings films={rated} />}
      {tab === 'estatisticas' && <Stats />}
    </div>
  );
}

function SortedGrid({ films, recentKey, empty, extra }) {
  const [sort, setSort] = useState('recent');
  const list = useMemo(() => [...films].sort(SORTS[sort].fn(recentKey)), [films, sort, recentKey]);
  return (
    <>
      {films.length > 0 && (
        <div className="grid-toolbar">
          <label>
            <span className="typed small">Ordenar</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {extra}
        </div>
      )}
      <FilmGrid films={list} empty={empty} />
    </>
  );
}

function Watchlist({ films }) {
  const [pick, setPick] = useState(null);
  const roll = () => setPick(shuffle(films.filter((f) => f.id !== pick?.id))[0] || films[0]);
  return (
    <>
      <SortedGrid
        films={films}
        recentKey="addedAt"
        empty="Sua lista está vazia. Use o ⏱ nos filmes para guardar o que quer ver."
        extra={
          films.length > 1 && (
            <button className="btn" onClick={roll}>
              <Icon name="shuffle" size={16} /> Sortear o filme da noite
            </button>
          )
        }
      />
      {pick && (
        <Modal title="A sessão de hoje é…" onClose={() => setPick(null)} className="pick-modal">
          <div className="pick">
            <Link to={`/filme/${pick.id}`} onClick={() => setPick(null)}>
              <Poster path={pick.poster_path} title={pick.title} size="w342" />
            </Link>
            <h3>{pick.title}</h3>
            <p className="typed">{yearOf(pick.release_date)}</p>
            <div className="modal-actions">
              <button className="btn ghost" onClick={roll}>
                <Icon name="shuffle" size={16} /> Sortear outro
              </button>
              <Link className="btn primary" to={`/filme/${pick.id}`} onClick={() => setPick(null)}>
                Abrir a ficha
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function Ratings({ films }) {
  if (!films.length) return <p className="empty">Você ainda não avaliou nenhum filme.</p>;
  const groups = {};
  for (const f of films) (groups[f.rating] ||= []).push(f);
  return Object.keys(groups)
    .map(Number)
    .sort((a, b) => b - a)
    .map((r) => (
      <section key={r} className="rating-group">
        <h3 className="rating-head">
          <StarRating value={r} readOnly size={20} /> <span className="count">{groups[r].length}</span>
        </h3>
        <FilmGrid films={groups[r].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'))} />
      </section>
    ));
}

function Diary() {
  const { diary, films } = useStore();
  const years = [...new Set(diary.map((e) => e.date.slice(0, 4)))].sort().reverse();
  const [year, setYear] = useState('');
  const list = diary
    .filter((e) => !year || e.date.startsWith(year))
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));

  if (!diary.length)
    return (
      <p className="empty">
        O diário está em branco. Abra a ficha de um filme e clique em <strong>Registrar no diário</strong>.
      </p>
    );

  const byMonth = [];
  for (const e of list) {
    const k = e.date.slice(0, 7);
    if (byMonth.at(-1)?.k !== k) byMonth.push({ k, items: [] });
    byMonth.at(-1).items.push(e);
  }

  return (
    <>
      {years.length > 1 && (
        <div className="grid-toolbar">
          <label>
            <span className="typed small">Ano</span>
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Todos</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="diary">
        {byMonth.map(({ k, items }) => (
          <section className="diary-month" key={k}>
            <h3 className="diary-month-head">
              <span>{monthName(Number(k.slice(5, 7)))}</span> <span className="typed">{k.slice(0, 4)}</span>
            </h3>
            <ol className="diary-list">
              {items.map((e) => {
                const f = films[e.filmId];
                if (!f) return null;
                return (
                  <li key={e.id} className="diary-row">
                    <span className="diary-day">{Number(e.date.slice(8, 10))}</span>
                    <Link to={`/filme/${f.id}`} className="diary-thumb">
                      <Poster path={f.poster_path} title={f.title} size="w92" />
                    </Link>
                    <div className="diary-info">
                      <Link to={`/filme/${f.id}`} className="diary-title">
                        {f.title}
                      </Link>
                      <span className="typed small">{yearOf(f.release_date)}</span>
                      {e.review && <p className="diary-review">{e.review}</p>}
                    </div>
                    <div className="diary-marks">
                      {e.rating != null && <span className="card-stars">{formatStars(e.rating)}</span>}
                      {f.favorite && <Icon name="heart" size={15} filled className="fav-ink" title="Favorito" />}
                      {e.rewatch && <Icon name="repeat" size={15} title="Revisão" />}
                      {e.review && <Icon name="review" size={15} title="Tem resenha" />}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

function Bars({ data, max, format = (v) => v }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar-row" key={d.k}>
          <span className="bar-label">{d.label ?? d.k}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(d.v / m) * 100}%` }} />
          </span>
          <span className="bar-val typed">{format(d.v)}</span>
        </div>
      ))}
    </div>
  );
}

function Stats() {
  const { films, diary } = useStore();
  const watched = Object.values(films).filter((f) => f.watched);
  if (!watched.length) return <p className="empty">As estatísticas aparecem depois dos primeiros filmes vistos.</p>;

  const thisYear = String(new Date().getFullYear());
  const yearViews = diary.filter((e) => e.date.startsWith(thisYear)).length;
  const minutes = watched.reduce((s, f) => s + (f.runtime || 0), 0);
  const withRuntime = watched.filter((f) => f.runtime).length;
  const rated = watched.filter((f) => f.rating != null);
  const avg = rated.length ? rated.reduce((s, f) => s + f.rating, 0) / rated.length : null;

  const hist = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({ k: r, label: formatStars(r), v: rated.filter((f) => f.rating === r).length }));

  const genreCount = {};
  for (const f of watched) for (const g of f.genre_ids || []) if (GENRES[g]) genreCount[g] = (genreCount[g] || 0) + 1;
  const genres = Object.entries(genreCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([g, v]) => ({ k: g, label: GENRES[g], v }));

  const decadeCount = {};
  for (const f of watched) {
    const y = parseInt(f.release_date, 10);
    if (y) decadeCount[Math.floor(y / 10) * 10] = (decadeCount[Math.floor(y / 10) * 10] || 0) + 1;
  }
  const decades = Object.entries(decadeCount)
    .sort((a, b) => a[0] - b[0])
    .map(([d, v]) => ({ k: d, label: `${d}s`, v }));

  const perYear = {};
  for (const e of diary) perYear[e.date.slice(0, 4)] = (perYear[e.date.slice(0, 4)] || 0) + 1;
  for (const f of watched)
    if (!diary.some((e) => e.filmId === f.id) && f.watchedAt) {
      const y = isoFromTs(f.watchedAt).slice(0, 4);
      perYear[y] = (perYear[y] || 0) + 1;
    }
  const years = Object.entries(perYear)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 8)
    .map(([y, v]) => ({ k: y, v }));

  return (
    <div className="stats">
      <div className="stat-cards">
        <div className="stat">
          <span className="stat-num">{watched.length}</span>
          <span className="typed small">filmes vistos</span>
        </div>
        <div className="stat">
          <span className="stat-num">{yearViews}</span>
          <span className="typed small">sessões em {thisYear}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{Math.round(minutes / 60)}</span>
          <span className="typed small">horas de projeção{withRuntime < watched.length ? '*' : ''}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{avg ? avg.toFixed(1).replace('.', ',') : '–'}</span>
          <span className="typed small">nota média</span>
        </div>
      </div>
      {withRuntime < watched.length && (
        <p className="fine">
          * Duração conhecida de {withRuntime} de {watched.length} filmes (abra a ficha de um filme para completar). Total: {formatRuntime(minutes)}.
        </p>
      )}

      <div className="stat-panels">
        {rated.length > 0 && (
          <section className="panel">
            <h3 className="mini-title">Distribuição das notas</h3>
            <Bars data={hist} />
          </section>
        )}
        {genres.length > 0 && (
          <section className="panel">
            <h3 className="mini-title">Gêneros mais vistos</h3>
            <Bars data={genres} />
          </section>
        )}
        {decades.length > 0 && (
          <section className="panel">
            <h3 className="mini-title">Por década de lançamento</h3>
            <Bars data={decades} />
          </section>
        )}
        {years.length > 0 && (
          <section className="panel">
            <h3 className="mini-title">Sessões por ano</h3>
            <Bars data={years} />
          </section>
        )}
      </div>
    </div>
  );
}
