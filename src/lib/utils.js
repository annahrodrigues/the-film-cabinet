// General utilities

export const GENRES = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Science Fiction',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930, 1920, 1910];

/** Keep only the film metadata we store (from a TMDB list item or detail). */
export function pickMeta(m) {
  const out = {
    id: Number(m.id),
    title: m.title ?? m.name,
    original_title: m.original_title,
    poster_path: m.poster_path,
    backdrop_path: m.backdrop_path,
    release_date: m.release_date,
    genre_ids: m.genre_ids ?? m.genres?.map((g) => g.id),
    runtime: m.runtime || undefined,
    // only when the response includes credits (film detail)
    directors: m.credits?.crew ? m.credits.crew.filter((c) => c.job === 'Director').map(({ id, name }) => ({ id, name })) : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

export const yearOf = (date) => (date ? String(date).slice(0, 4) : '');

export function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function isoFromTs(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso, { short = false } = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!m) return String(y);
  const mm = short ? MONTHS_SHORT[m - 1] : MONTHS[m - 1];
  return d ? `${mm} ${d}, ${y}` : `${mm} ${y}`;
}

export const monthName = (m) => MONTHS[m - 1];

export function formatRuntime(min) {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

export function formatStars(r) {
  if (r == null) return '';
  return '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
}

export const formatNumber = (n) => new Intl.NumberFormat('en-US').format(n);

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function downloadFile(name, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const COUNTRIES = [
  ['US', 'United States'],
  ['GB', 'United Kingdom'],
  ['FR', 'France'],
  ['IT', 'Italy'],
  ['DE', 'Germany'],
  ['ES', 'Spain'],
  ['SE', 'Sweden'],
  ['DK', 'Denmark'],
  ['PL', 'Poland'],
  ['RU', 'Russia'],
  ['JP', 'Japan'],
  ['KR', 'South Korea'],
  ['HK', 'Hong Kong'],
  ['CN', 'China'],
  ['TW', 'Taiwan'],
  ['IN', 'India'],
  ['IR', 'Iran'],
  ['BR', 'Brazil'],
  ['AR', 'Argentina'],
  ['MX', 'Mexico'],
  ['CA', 'Canada'],
  ['AU', 'Australia'],
];

/** First genre name of a TMDB list item or detail. */
export const genreName = (m) => GENRES[m.genre_ids?.[0]] || m.genres?.[0]?.name || '';
