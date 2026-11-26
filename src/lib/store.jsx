// Cabinet state: films, diary and settings, persisted in localStorage.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { configureTmdb } from './tmdb';
import { pickMeta, uid } from './utils';

const STORAGE_KEY = 'the-film-cabinet:v1';

const empty = () => ({ films: {}, diary: [], people: {}, settings: { tmdbKey: '' } });

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty();
    const d = JSON.parse(raw);
    return {
      films: d.films || {},
      people: d.people || {},
      diary: d.diary || [],
      settings: { ...empty().settings, ...(d.settings || {}) },
    };
  } catch {
    return empty();
  }
}

const blank = (meta) => ({
  ...pickMeta(meta),
  watched: false,
  watchlist: false,
  favorite: false,
  rating: null,
  addedAt: Date.now(),
});

const markWatched = (f, at) => ({
  ...f,
  watched: true,
  watchlist: false,
  watchedAt: f.watchedAt || at || Date.now(),
});

const isEmptyFilm = (f, diary) =>
  !f.watched && !f.watchlist && !f.favorite && f.rating == null && !diary.some((e) => e.filmId === f.id);

function applyFilm(state, meta, fn) {
  const id = Number(meta.id);
  const prev = state.films[id] || blank(meta);
  const merged = { ...prev, ...pickMeta(meta) };
  const next = { ...fn(merged), updatedAt: Date.now() };
  const films = { ...state.films };
  if (isEmptyFilm(next, state.diary)) delete films[id];
  else films[id] = next;
  return { ...state, films };
}

function cleanup(state, filmId) {
  const f = state.films[filmId];
  if (f && isEmptyFilm(f, state.diary)) {
    const films = { ...state.films };
    delete films[filmId];
    return { ...state, films };
  }
  return state;
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);

  // Keep the TMDB client on the current key (synchronously, before children fetch)
  configureTmdb(state.settings.tmdbKey);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  }, [state]);

  // Sync across open tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setState(load());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const actions = useMemo(
    () => ({
      toggleWatched: (meta) =>
        setState((s) =>
          applyFilm(s, meta, (f) => (f.watched ? { ...f, watched: false, watchedAt: undefined, rating: null } : markWatched(f))),
        ),
      toggleWatchlist: (meta) => setState((s) => applyFilm(s, meta, (f) => ({ ...f, watchlist: !f.watchlist }))),
      toggleFavorite: (meta) => setState((s) => applyFilm(s, meta, (f) => ({ ...f, favorite: !f.favorite }))),
      /** Favorite a person (director, actor…). Stores just what the Favorites tab needs. */
      toggleFavoritePerson: (p) =>
        setState((s) => {
          const people = { ...s.people };
          if (people[p.id]) delete people[p.id];
          else
            people[p.id] = {
              id: p.id,
              name: p.name,
              profile_path: p.profile_path || null,
              known_for_department: p.known_for_department || '',
              favoritedAt: Date.now(),
            };
          return { ...s, people };
        }),
      setRating: (meta, rating) =>
        setState((s) => applyFilm(s, meta, (f) => (rating == null ? { ...f, rating: null } : { ...markWatched(f), rating }))),
      refreshMeta: (meta) =>
        setState((s) => (s.films[meta.id] ? { ...s, films: { ...s.films, [meta.id]: { ...s.films[meta.id], ...pickMeta(meta) } } } : s)),

      addEntry: (meta, { date, rating, review, rewatch, favorite }) =>
        setState((s) => {
          const entry = {
            id: uid(),
            filmId: Number(meta.id),
            date,
            rating: rating ?? null,
            review: review?.trim() || '',
            rewatch: !!rewatch,
            createdAt: Date.now(),
          };
          const withEntry = { ...s, diary: [...s.diary, entry] };
          return applyFilm(withEntry, meta, (f) => {
            let n = markWatched(f, new Date(date + 'T12:00:00').getTime());
            if (rating != null) n.rating = rating;
            if (favorite !== undefined) n.favorite = favorite;
            return n;
          });
        }),
      updateEntry: (id, patch) =>
        setState((s) => {
          const diary = s.diary.map((e) => (e.id === id ? { ...e, ...patch, review: (patch.review ?? e.review)?.trim() || '' } : e));
          return { ...s, diary };
        }),
      deleteEntry: (id) =>
        setState((s) => {
          const e = s.diary.find((x) => x.id === id);
          const next = { ...s, diary: s.diary.filter((x) => x.id !== id) };
          return e ? cleanup(next, e.filmId) : next;
        }),

      setSettings: (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })),

      /** Restore a JSON backup. mode: 'merge' | 'replace' */
      importBackup: (data, mode) =>
        setState((s) => {
          const films = data.films || {};
          const diary = data.diary || [];
          const people = data.people || {};
          if (mode === 'replace') return { ...s, films, diary, people };
          const merged = { ...s.films };
          for (const [id, f] of Object.entries(films)) {
            const cur = merged[id];
            if (!cur) {
              merged[id] = f;
              continue;
            }
            const watched = cur.watched || f.watched;
            merged[id] = {
              ...cur,
              ...f,
              watched,
              watchlist: !watched && (cur.watchlist || f.watchlist),
              favorite: cur.favorite || f.favorite,
              rating: f.rating ?? cur.rating,
              watchedAt: [cur.watchedAt, f.watchedAt].filter(Boolean).sort((a, b) => a - b)[0],
            };
          }
          const ids = new Set(s.diary.map((e) => e.id));
          return { ...s, films: merged, people: { ...s.people, ...people }, diary: [...s.diary, ...diary.filter((e) => !ids.has(e.id))] };
        }),

      /** Apply records coming from a Letterboxd import. */
      bulkImport: (records) =>
        setState((s) => {
          let next = s;
          for (const r of records) {
            const existingDates = new Set(next.diary.filter((e) => e.filmId === r.meta.id).map((e) => e.date));
            const newEntries = r.entries
              .filter((e) => e.date && !existingDates.has(e.date))
              .map((e) => ({
                id: uid(),
                filmId: r.meta.id,
                date: e.date,
                rating: e.rating,
                review: e.review || '',
                rewatch: !!e.rewatch,
                createdAt: Date.now(),
                source: 'letterboxd',
              }));
            next = { ...next, diary: [...next.diary, ...newEntries] };
            const lastEntryRating = [...r.entries].sort((a, b) => (a.date < b.date ? 1 : -1)).find((e) => e.rating != null)?.rating;
            next = applyFilm(next, r.meta, (f) => {
              let n = { ...f };
              if (r.watched) n = markWatched(n, r.firstDate ? new Date(r.firstDate + 'T12:00:00').getTime() : undefined);
              const rating = r.rating ?? lastEntryRating;
              if (rating != null) n.rating = rating;
              if (r.watchlist && !n.watched) n.watchlist = true;
              if (r.liked) n.favorite = true;
              return n;
            });
          }
          return next;
        }),

      resetAll: () => setState((s) => ({ ...empty(), settings: s.settings })),
    }),
    [],
  );

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore used outside StoreProvider');
  return ctx;
}

export function exportData(state) {
  return JSON.stringify(
    {
      app: 'the-film-cabinet',
      version: 1,
      exportedAt: new Date().toISOString(),
      films: state.films,
      people: state.people,
      diary: state.diary,
    },
    null,
    2,
  );
}
