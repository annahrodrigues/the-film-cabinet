// Theme preference: 'system' (follows the OS), 'light' or 'dark'. A manual choice is remembered.
import { useState } from 'react';

const KEY = 'the-film-cabinet:theme';

export function getThemePref() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(pref) {
  const el = document.documentElement;
  if (pref === 'system') el.removeAttribute('data-theme');
  else el.setAttribute('data-theme', pref);
}

export function useTheme() {
  const [pref, setPref] = useState(getThemePref);
  const set = (p) => {
    setPref(p);
    applyTheme(p);
    try {
      if (p === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, p);
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  };
  return [pref, set];
}
