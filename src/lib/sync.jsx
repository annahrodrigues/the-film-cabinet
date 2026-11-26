// Account + sync with the sync server (see /worker).
// Sign-in uses only a username and a password. On sign-in, whatever this browser
// already has (watched, favorites, diary…) is merged into the account.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SYNC_URL } from '../config';
import { useStore } from './store';
import { locale, t } from './i18n';

const KEY = 'the-film-cabinet:account';
const PUSH_DELAY = 2000;
const PULL_EVERY = 60_000;

function loadAccount() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    return a?.token ? a : null;
  } catch {
    return null;
  }
}
function saveAccount(a) {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

export const normalizeUsername = (u) => String(u || '').trim().toLowerCase();

/** The password never leaves the browser: we send a slow PBKDF2-derived key instead. */
async function deriveSecret(username, password) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`the-film-cabinet:${username}`), iterations: 310_000 },
    base,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export class SyncError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function call(path, { method = 'GET', token, body } = {}) {
  let r;
  try {
    r = await fetch(SYNC_URL + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new SyncError(t('Can’t reach the sync server. Check your connection.'), 0);
  }
  const j = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok && r.status !== 409) throw new SyncError(j?.error ? t(j.error) : t('Sync error {n}.', { n: r.status }), r.status);
  return { status: r.status, body: j };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const isEmpty = (d) => !Object.keys(d.films || {}).length && !(d.diary || []).length && !Object.keys(d.people || {}).length;

const SyncContext = createContext(null);

export function SyncProvider({ children }) {
  const store = useStore();
  const [account, setAccount] = useState(loadAccount); // { username, token, version, dirty, syncedAt }
  const [status, setStatus] = useState({ state: 'idle' }); // idle | syncing | error | offline

  const storeRef = useRef(store);
  storeRef.current = store;
  const accRef = useRef(account);
  const dirty = useRef(!!account?.dirty);
  const applyingRemote = useRef(false);
  const busy = useRef(false);
  const timer = useRef(null);
  const firstRun = useRef(true);

  const setAcc = useCallback((next) => {
    accRef.current = next;
    setAccount(next);
    saveAccount(next);
  }, []);
  const patchAcc = useCallback((p) => accRef.current && setAcc({ ...accRef.current, ...p }), [setAcc]);

  const snapshot = () => {
    const s = storeRef.current;
    return { films: s.films, diary: s.diary, people: s.people, settings: { tmdbKey: s.settings.tmdbKey } };
  };

  /** Bring the account's copy into this browser: 'replace' or 'merge'. */
  const applyRemote = (data, mode) => {
    if (!data) return;
    applyingRemote.current = true;
    const s = storeRef.current;
    s.importBackup({ films: data.films || {}, diary: data.diary || [], people: data.people || {} }, mode);
    const key = data.settings?.tmdbKey;
    if (key && (mode === 'replace' || !s.settings.tmdbKey)) s.setSettings({ tmdbKey: key });
  };

  const fail = useCallback(
    (e) => {
      if (e.status === 401) {
        // session ended: keep everything in this browser, just sign out
        setAcc(null);
        setStatus({ state: 'error', message: t('Your session ended. Sign in again to keep syncing.') });
      } else setStatus({ state: e.status === 0 ? 'offline' : 'error', message: e.message });
    },
    [setAcc],
  );

  const push = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = null;
    const a = accRef.current;
    if (!a || busy.current) return;
    busy.current = true;
    setStatus({ state: 'syncing' });
    try {
      for (let i = 0; i < 4; i++) {
        dirty.current = false; // changes made while this request runs will set it again
        const r = await call('/cabinet', { method: 'PUT', token: a.token, body: { baseVersion: accRef.current.version || 0, data: snapshot() } });
        if (r.status === 409) {
          // another device saved first: merge its copy with ours, then try again
          dirty.current = true;
          applyRemote(r.body.data, 'merge');
          patchAcc({ version: r.body.version });
          await wait(50);
          continue;
        }
        patchAcc({ version: r.body.version, dirty: dirty.current, syncedAt: Date.now() });
        break;
      }
      setStatus({ state: 'idle' });
    } catch (e) {
      dirty.current = true;
      patchAcc({ dirty: true });
      fail(e);
    } finally {
      busy.current = false;
    }
    if (dirty.current && accRef.current && !timer.current) timer.current = setTimeout(() => push(), PUSH_DELAY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fail, patchAcc]);

  const pull = useCallback(async () => {
    const a = accRef.current;
    if (!a || busy.current) return;
    busy.current = true;
    let needPush = false;
    try {
      const r = await call('/cabinet', { token: a.token });
      if (r.body.version > (accRef.current?.version || 0)) {
        if (dirty.current) {
          applyRemote(r.body.data, 'merge');
          needPush = true;
        } else applyRemote(r.body.data, 'replace');
        patchAcc({ version: r.body.version, syncedAt: Date.now() });
      } else patchAcc({ syncedAt: Date.now() });
      if (dirty.current) needPush = true;
      setStatus({ state: 'idle' });
    } catch (e) {
      fail(e);
    } finally {
      busy.current = false;
    }
    if (needPush) {
      await wait(50);
      push();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fail, patchAcc, push]);

  // Local changes → save to the account a moment later
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (applyingRemote.current) {
      applyingRemote.current = false;
      return;
    }
    if (!accRef.current) return;
    dirty.current = true;
    patchAcc({ dirty: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => push(), PUSH_DELAY);
  }, [store.films, store.diary, store.people, store.settings.tmdbKey, patchAcc, push]);

  // Fetch the latest copy on open, on focus and every minute while visible
  const signedIn = !!account;
  useEffect(() => {
    if (!signedIn || !SYNC_URL) return;
    pull();
    const onVisible = () => document.visibilityState === 'visible' && pull();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const iv = setInterval(onVisible, PULL_EVERY);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      clearInterval(iv);
    };
  }, [signedIn, pull]);

  // Save pending changes before the tab closes, when possible
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && dirty.current) push();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [push]);

  /** mode: 'login' | 'signup' */
  const signIn = useCallback(
    async (mode, username, password) => {
      const u = normalizeUsername(username);
      const secret = await deriveSecret(u, password);
      const r = await call(mode === 'signup' ? '/signup' : '/login', { method: 'POST', body: { username: u, secret } });
      const token = r.body.token;
      setStatus({ state: 'syncing' });
      const remote = await call('/cabinet', { token });
      const local = snapshot();
      setAcc({ username: r.body.username, token, version: remote.body.version, dirty: false, syncedAt: Date.now() });
      if (remote.body.data && !isEmpty(remote.body.data)) {
        // the account already has a cabinet: keep it and add what this browser has
        applyRemote(remote.body.data, isEmpty(local) ? 'replace' : 'merge');
        if (!isEmpty(local) || (!remote.body.data.settings?.tmdbKey && local.settings.tmdbKey)) {
          dirty.current = true;
          await wait(80);
          await push();
        } else setStatus({ state: 'idle' });
      } else {
        // new or empty account: upload what this browser has
        dirty.current = true;
        await push();
      }
      return { merged: !isEmpty(local) && !!remote.body.data && !isEmpty(remote.body.data), uploaded: !isEmpty(local) };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [push, setAcc],
  );

  /** Sign out. clearLocal removes this account's cabinet from the browser. */
  const signOut = useCallback(
    async ({ clearLocal }) => {
      const a = accRef.current;
      if (!a) return;
      if (dirty.current) await push();
      if (dirty.current && !window.confirm(t('Some recent changes haven’t reached your account yet. Sign out anyway?'))) return;
      try {
        await call('/logout', { method: 'POST', token: a.token });
      } catch {
        /* the session expires on its own */
      }
      clearTimeout(timer.current);
      dirty.current = false;
      setAcc(null);
      setStatus({ state: 'idle' });
      if (clearLocal) {
        applyingRemote.current = true;
        storeRef.current.resetAll();
        storeRef.current.setSettings({ tmdbKey: '' });
      }
    },
    [push, setAcc],
  );

  const deleteAccount = useCallback(
    async (password) => {
      const a = accRef.current;
      if (!a) return;
      const secret = await deriveSecret(a.username, password);
      await call('/account', { method: 'DELETE', token: a.token, body: { secret } });
      clearTimeout(timer.current);
      dirty.current = false;
      setAcc(null);
      setStatus({ state: 'idle' });
    },
    [setAcc],
  );

  const value = useMemo(
    () => ({
      enabled: !!SYNC_URL,
      account,
      status,
      signIn,
      signOut,
      deleteAccount,
      syncNow: () => (dirty.current ? push() : pull()),
    }),
    [account, status, signIn, signOut, deleteAccount, push, pull],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  return useContext(SyncContext);
}

export function syncLabel(account, status) {
  if (status.state === 'syncing') return t('Saving to your account…');
  if (status.state === 'offline') return t('Offline — changes will sync when you’re back.');
  if (status.state === 'error') return t(status.message);
  if (account?.dirty) return t('Changes waiting to sync.');
  if (account?.syncedAt) {
    const mins = Math.round((Date.now() - account.syncedAt) / 60000);
    if (mins < 1) return t('Synced just now.');
    if (mins < 60) return t('Synced {n} min ago.', { n: mins });
    return t('Synced {when}.', { when: new Date(account.syncedAt).toLocaleString(locale()) });
  }
  return t('Synced.');
}
