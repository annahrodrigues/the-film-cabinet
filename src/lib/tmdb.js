// Minimal TMDB API client (https://developer.themoviedb.org)
import { useEffect, useState } from 'react';
import { SYNC_URL } from '../config';

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
// The sync server forwards TMDB requests with the site's own key, so visitors don't need one.
const PROXY = SYNC_URL ? `${SYNC_URL}/tmdb` : '';

let apiKey = '';
let language = 'en-US';
const cache = new Map();

export function configureTmdb(key) {
  const k = (key || '').trim();
  if (k !== apiKey) {
    apiKey = k;
    cache.clear();
  }
}

/** True when films can be fetched: a personal key, or the site's server key. */
export const hasKey = () => !!apiKey || !!PROXY;
export const usesServerKey = () => !apiKey && !!PROXY;
export const serverKeyAvailable = () => !!PROXY;

export function setTmdbLanguage(l) {
  if (l !== language) {
    language = l;
    cache.clear();
  }
}
export const tmdbLanguage = () => language;

export const img = (path, size = 'w342') => (path ? `${IMG}${size}${path}` : null);

export class TmdbError extends Error {}

/**
 * Accepts either the "API Key" (v3, 32 chars) or the
 * "API Read Access Token" (v4, a long JWT).
 */
export async function tmdb(path, params = {}, { key } = {}) {
  const k = (key ?? apiKey).trim();
  if (!k && !PROXY) throw new TmdbError('TMDB key not set.');
  const bearer = k.length > 40;
  const url = new URL((k ? BASE : PROXY) + path);
  const p = { language, ...params };
  if (k && !bearer) p.api_key = k;
  for (const [a, b] of Object.entries(p)) {
    if (b !== undefined && b !== null && b !== '') url.searchParams.set(a, b);
  }
  const cacheKey = url.toString() + (bearer ? `#${k.slice(-12)}` : '');
  const useCache = key === undefined;
  if (useCache && cache.has(cacheKey)) return cache.get(cacheKey);

  const headers = { accept: 'application/json' };
  if (k && bearer) headers.Authorization = `Bearer ${k}`;

  const req = fetch(url, { headers }).then(async (r) => {
    if (!r.ok) {
      let msg = `Error ${r.status} while talking to TMDB.`;
      try {
        const j = await r.json();
        if (j.status_message) msg = j.status_message;
      } catch {
        /* ignore */
      }
      if (r.status === 401) msg = 'Invalid TMDB key.';
      throw new TmdbError(msg);
    }
    return r.json();
  });
  if (useCache) {
    cache.set(cacheKey, req);
    req.catch(() => cache.delete(cacheKey));
  }
  return req;
}

export const api = {
  trending: (page = 1) => tmdb('/trending/movie/week', { page }),
  nowPlaying: (page = 1) => tmdb('/movie/now_playing', { page, region: 'BR' }),
  upcoming: (page = 1) => tmdb('/movie/upcoming', { page, region: 'BR' }),
  topRated: (page = 1) => tmdb('/movie/top_rated', { page }),
  discover: (params) => tmdb('/discover/movie', { include_adult: false, ...params }),
  search: (query, page = 1, year) => tmdb('/search/movie', { query, page, year, include_adult: false }),
  searchPeople: (query) => tmdb('/search/person', { query, include_adult: false }),
  movie: (id) =>
    tmdb(`/movie/${id}`, {
      append_to_response: 'credits,videos,recommendations,watch/providers,release_dates',
      include_video_language: language.startsWith('pt') ? 'pt,en,null' : 'en,null',
    }),
  movieCredits: (id) => tmdb(`/movie/${id}`, { append_to_response: 'credits' }),
  movieEn: (id) => tmdb(`/movie/${id}`, { language: 'en-US' }),
  personEn: (id) => tmdb(`/person/${id}`, { language: 'en-US' }),
  recommendations: (id) => tmdb(`/movie/${id}/recommendations`),
  person: (id) => tmdb(`/person/${id}`, { append_to_response: 'movie_credits' }),
  validate: (key) => tmdb('/configuration', {}, { key }),
};

/** Tiny hook for async calls. */
export function useAsync(fn, deps) {
  const [st, setSt] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    setSt((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(fn)
      .then(
        (data) => alive && setSt({ data, error: null, loading: false }),
        (error) => alive && setSt({ data: null, error, loading: false }),
      );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return st;
}
