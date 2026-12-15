// Going back: a safe "back" action, plus memory of what each visited screen looked like
// (scroll position, chosen tab, extra results loaded) so returning lands where you left off.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { getLang } from './i18n';

const KEY = 'the-film-cabinet:scroll';
const RESTORE_MS = 4000;

// each history entry has its own key; only the first one of a visit is called "default"
const entryId = (loc) => (loc.key === 'default' ? `default:${loc.pathname}${loc.search}` : loc.key);

/** Previous screen, or the home page when this one was opened directly (link, shortcut). */
export function useGoBack() {
  const nav = useNavigate();
  return useCallback(() => {
    if (window.history.state?.idx > 0) nav(-1);
    else nav('/', { replace: true });
  }, [nav]);
}

function loadPositions() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
const positions = loadPositions();
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(positions));
  } catch {
    /* storage blocked: positions last until the page is reloaded */
  }
});
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

/** New screens open at the top; going back returns to the saved position, even while content is still loading. */
export function useScrollMemory() {
  const loc = useLocation();
  const type = useNavigationType();
  const id = entryId(loc);
  const lastPath = useRef(null);

  useLayoutEffect(() => {
    const samePage = lastPath.current === loc.pathname;
    lastPath.current = loc.pathname;

    let restoring = false;
    const save = () => {
      if (!restoring) positions[id] = window.scrollY;
    };

    let stop = () => {};
    const target = type === 'POP' ? positions[id] || 0 : samePage ? null : 0;
    if (target !== null) window.scrollTo(0, target);
    if (target > 0) {
      restoring = true;
      // the page grows as films load: keep aiming for the saved spot until the reader takes over
      const ro = new ResizeObserver(() => window.scrollTo(0, target));
      ro.observe(document.body);
      const userEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
      const finish = () => {
        stop();
        save();
      };
      const timer = setTimeout(finish, RESTORE_MS);
      stop = () => {
        restoring = false;
        ro.disconnect();
        clearTimeout(timer);
        userEvents.forEach((e) => window.removeEventListener(e, finish));
      };
      userEvents.forEach((e) => window.addEventListener(e, finish, { passive: true }));
    } else save();

    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('click', save, true); // right before a link is followed
    return () => {
      window.removeEventListener('scroll', save);
      window.removeEventListener('click', save, true);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}

const kept = new Map();

/** useState that is remembered per visited screen, so it is still there after going back. */
export function useKept(name, initial) {
  const id = `${entryId(useLocation())}:${getLang()}:${name}`;
  const [cell, setCell] = useState(() => ({ id, v: kept.has(id) ? kept.get(id) : initial }));
  let { v } = cell;
  if (cell.id !== id) {
    // same component, another history entry
    if (kept.has(id)) v = kept.get(id);
    setCell({ id, v });
  }
  useEffect(() => {
    kept.set(id, v);
  }, [id, v]);
  const set = useCallback((next) => setCell((c) => ({ ...c, v: typeof next === 'function' ? next(c.v) : next })), []);
  return [v, set];
}
