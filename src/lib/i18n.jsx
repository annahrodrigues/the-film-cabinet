// Interface language: English (default) or Brazilian Portuguese.
// Strings are written in English in the code and looked up in the Portuguese dictionary.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import PT from './i18n-pt';
import { setTmdbLanguage } from './tmdb';

const KEY = 'the-film-cabinet:lang';
let current = 'en';

export const getLang = () => current;
export const locale = () => (current === 'pt' ? 'pt-BR' : 'en-US');

/** Translate an English UI string. Placeholders like {n} are filled from vars. */
export function t(s, vars) {
  let out = current === 'pt' ? PT[s] ?? s : s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return out;
}

/** Plural: tn(n, '{n} film', '{n} films') */
export const tn = (n, one, many, vars) => t(n === 1 ? one : many, { n, ...vars });

/** "A, B and C" */
export function joinList(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${t('and')} ${items[items.length - 1]}`;
}

function load() {
  try {
    return localStorage.getItem(KEY) === 'pt' ? 'pt' : 'en';
  } catch {
    return 'en';
  }
}

const LangContext = createContext({ lang: 'en', setLang: () => {} });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(load);
  // set synchronously so everything rendered below uses the right language
  current = lang;
  setTmdbLanguage(lang === 'pt' ? 'pt-BR' : 'en-US');

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang: (l) => {
        setLangState(l);
        try {
          if (l === 'pt') localStorage.setItem(KEY, 'pt');
          else localStorage.removeItem(KEY);
        } catch {
          /* storage blocked: lasts for this visit */
        }
      },
    }),
    [lang],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** compact: short "EN / PT" buttons for the header (full names stay available to screen readers). */
export function LanguageSwitch({ compact = false }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`theme-switch ${compact ? 'lang-compact' : ''}`} role="group" aria-label={t('Language')}>
      <span className={compact ? 'sr-only' : 'meta'}>{t('Language')}</span>
      <button type="button" className="seg" lang="en" aria-pressed={lang === 'en'} aria-label={compact ? 'English' : undefined} onClick={() => setLang('en')}>
        {compact ? 'EN' : 'English'}
      </button>
      <button type="button" className="seg" lang="pt-BR" aria-pressed={lang === 'pt'} aria-label={compact ? 'Português' : undefined} onClick={() => setLang('pt')}>
        {compact ? 'PT' : 'Português'}
      </button>
    </div>
  );
}
