// General utilities
import { getLang, locale } from './i18n';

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

const GENRES_PT = {
  28: 'Ação',
  12: 'Aventura',
  16: 'Animação',
  35: 'Comédia',
  80: 'Crime',
  99: 'Documentário',
  18: 'Drama',
  10751: 'Família',
  14: 'Fantasia',
  36: 'História',
  27: 'Terror',
  10402: 'Música',
  9648: 'Mistério',
  10749: 'Romance',
  878: 'Ficção científica',
  10770: 'Filme para TV',
  53: 'Suspense',
  10752: 'Guerra',
  37: 'Faroeste',
};

/** Genre name in the current language. */
export const genreLabel = (id) => (getLang() === 'pt' ? GENRES_PT[id] : GENRES[id]) || '';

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
const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_PT_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatDate(iso, { short = false } = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!m) return String(y);
  if (getLang() === 'pt') {
    const mm = short ? MONTHS_PT_SHORT[m - 1] : MONTHS_PT[m - 1];
    if (!d) return `${mm} de ${y}`;
    return short ? `${d} ${mm} ${y}` : `${d} de ${mm} de ${y}`;
  }
  const mm = short ? MONTHS_SHORT[m - 1] : MONTHS[m - 1];
  return d ? `${mm} ${d}, ${y}` : `${mm} ${y}`;
}

export const monthName = (m) => (getLang() === 'pt' ? MONTHS_PT[m - 1] : MONTHS[m - 1]);

export function formatRuntime(min) {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  const u = getLang() === 'pt' ? 'min' : 'm';
  return h ? `${h}h${m ? ` ${m}${u}` : ''}` : `${m}${u}`;
}

export function formatStars(r) {
  if (r == null) return '';
  return '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
}

export const formatNumber = (n) => new Intl.NumberFormat(locale()).format(n);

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
  ['US', 'United States', 'Estados Unidos'],
  ['GB', 'United Kingdom', 'Reino Unido'],
  ['FR', 'France', 'França'],
  ['IT', 'Italy', 'Itália'],
  ['DE', 'Germany', 'Alemanha'],
  ['ES', 'Spain', 'Espanha'],
  ['SE', 'Sweden', 'Suécia'],
  ['DK', 'Denmark', 'Dinamarca'],
  ['PL', 'Poland', 'Polônia'],
  ['RU', 'Russia', 'Rússia'],
  ['JP', 'Japan', 'Japão'],
  ['KR', 'South Korea', 'Coreia do Sul'],
  ['HK', 'Hong Kong', 'Hong Kong'],
  ['CN', 'China', 'China'],
  ['TW', 'Taiwan', 'Taiwan'],
  ['IN', 'India', 'Índia'],
  ['IR', 'Iran', 'Irã'],
  ['BR', 'Brazil', 'Brasil'],
  ['AR', 'Argentina', 'Argentina'],
  ['MX', 'Mexico', 'México'],
  ['CA', 'Canada', 'Canadá'],
  ['AU', 'Australia', 'Austrália'],
];

/** Countries as [code, name] in the current language. */
export const countryList = () => COUNTRIES.map(([c, en, pt]) => [c, getLang() === 'pt' ? pt : en]);

/** First genre name of a TMDB list item or detail. */
export const genreName = (m) => genreLabel(m.genre_ids?.[0]) || m.genres?.[0]?.name || '';
