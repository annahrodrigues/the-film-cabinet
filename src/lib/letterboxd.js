// Importação do export do Letterboxd (Settings → Data → Export your data).
// Aceita o .zip inteiro ou os .csv soltos (diary, ratings, watched, watchlist, reviews, likes/films).
import { unzipSync, strFromU8 } from 'fflate';
import { api } from './tmdb';
import { pickMeta } from './utils';

export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((x) => x !== ''));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, j) => [h.trim(), r[j] ?? ''])));
}

function classify(path, rows) {
  const name = path.toLowerCase();
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  if (name.includes('deleted') || name.includes('orphaned') || name.includes('lists/')) return null;
  if (name.endsWith('reviews.csv') || cols.includes('Review')) return 'reviews';
  if (name.endsWith('diary.csv') || cols.includes('Watched Date')) return 'diary';
  if (name.endsWith('ratings.csv')) return 'ratings';
  if (name.endsWith('watchlist.csv')) return 'watchlist';
  if (name.includes('likes') && name.endsWith('films.csv')) return 'likes';
  if (name.endsWith('films.csv')) return 'likes';
  if (name.endsWith('watched.csv')) return 'watched';
  return null;
}

/** Lê os arquivos escolhidos e devolve [{ kind, rows }] */
export async function readFiles(fileList) {
  const out = [];
  for (const file of fileList) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
      for (const [path, bytes] of Object.entries(entries)) {
        if (!path.toLowerCase().endsWith('.csv')) continue;
        const rows = parseCSV(strFromU8(bytes));
        const kind = classify(path, rows);
        if (kind) out.push({ kind, rows });
      }
    } else if (file.name.toLowerCase().endsWith('.csv')) {
      const rows = parseCSV(await file.text());
      const kind = classify(file.name, rows);
      if (kind) out.push({ kind, rows });
    }
  }
  return out;
}

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 2) / 2 : null;
};

/** Junta tudo por filme (Nome + Ano). */
export function collect(files) {
  const films = new Map();
  const get = (r) => {
    const k = `${r.Name}|${r.Year}`;
    if (!films.has(k))
      films.set(k, { name: r.Name, year: r.Year, watched: false, rating: null, watchlist: false, liked: false, firstDate: null, entries: new Map() });
    return films.get(k);
  };
  // ordem importa: diário antes das resenhas para casar as datas
  const order = { watched: 0, ratings: 1, watchlist: 2, likes: 3, diary: 4, reviews: 5 };
  for (const { kind, rows } of [...files].sort((a, b) => order[a.kind] - order[b.kind])) {
    for (const r of rows) {
      if (!r.Name) continue;
      const f = get(r);
      switch (kind) {
        case 'watched':
          f.watched = true;
          if (!f.firstDate || r.Date < f.firstDate) f.firstDate = r.Date;
          break;
        case 'ratings':
          f.watched = true;
          f.rating = num(r.Rating);
          break;
        case 'watchlist':
          f.watchlist = true;
          break;
        case 'likes':
          f.liked = true;
          break;
        case 'diary':
        case 'reviews': {
          f.watched = true;
          const d = r['Watched Date'] || r.Date;
          if (!d) break;
          const e = f.entries.get(d) || { date: d, rating: null, rewatch: false, review: '' };
          if (num(r.Rating) != null) e.rating = num(r.Rating);
          if (r.Rewatch === 'Yes') e.rewatch = true;
          if (r.Review) e.review = r.Review;
          f.entries.set(d, e);
          if (!f.firstDate || d < f.firstDate) f.firstDate = d;
          break;
        }
        default:
      }
    }
  }
  return [...films.values()].map((f) => ({ ...f, watchlist: f.watchlist && !f.watched, entries: [...f.entries.values()] }));
}

async function match(name, year) {
  const y = parseInt(year, 10);
  let res = await api.search(name, 1, y || undefined);
  let hit = res.results?.[0];
  if (!hit) {
    res = await api.search(name);
    hit = res.results?.find((m) => y && Math.abs(parseInt(m.release_date, 10) - y) <= 1) || res.results?.[0];
  }
  return hit || null;
}

/** Casa cada filme com a TMDB. onProgress(done, total) */
export async function matchAll(items, onProgress, concurrency = 5) {
  const matched = [];
  const failed = [];
  let done = 0;
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const item = items[idx++];
      try {
        const hit = await match(item.name, item.year);
        if (hit) matched.push({ ...item, meta: pickMeta(hit) });
        else failed.push(item);
      } catch {
        failed.push(item);
      }
      onProgress?.(++done, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return { matched, failed };
}
