// The Film Cabinet — sync server (Cloudflare Worker + D1).
// Username/password accounts and one JSON "cabinet" per account.
//
// Passwords never reach this server: the browser derives a key from the password
// with PBKDF2 (slow on purpose) and sends that "secret". Here we only keep a salted
// SHA-256 of the secret, and a SHA-256 of each session token.

const MAX_BYTES = 2_000_000; // per cabinet
const SESSION_MS = 180 * 24 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message);
};

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readJson(req) {
  const text = await req.text();
  if (text.length > MAX_BYTES + 10_000) fail(413, 'Your cabinet is too large to sync.');
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    fail(400, 'Invalid request.');
  }
}

function credentials(body) {
  const username = String(body.username || '').trim().toLowerCase();
  const secret = String(body.secret || '');
  if (!USERNAME_RE.test(username)) fail(400, 'Usernames use 3–30 letters, numbers, dots, dashes or underscores.');
  if (secret.length < 40 || secret.length > 100) fail(400, 'Invalid request.');
  return { username, secret };
}

async function newSession(env, username) {
  const token = randomHex(32);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, username, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), username, now + SESSION_MS),
  ]);
  return { token, username };
}

async function authed(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([a-f0-9]{64})$/);
  if (!m) fail(401, 'Please sign in again.');
  const row = await env.DB.prepare('SELECT username FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await sha256(m[1]), Date.now())
    .first();
  if (!row) fail(401, 'Your session has ended. Please sign in again.');
  return { username: row.username, tokenHash: await sha256(m[1]) };
}

async function checkPassword(env, username, secret) {
  const now = Date.now();
  const att = await env.DB.prepare('SELECT count, window_start FROM attempts WHERE username = ?').bind(username).first();
  if (att && now - att.window_start < ATTEMPT_WINDOW_MS && att.count >= MAX_ATTEMPTS) fail(429, 'Too many attempts. Try again in a few minutes.');
  const user = await env.DB.prepare('SELECT salt, hash FROM users WHERE username = ?').bind(username).first();
  const ok = !!user && safeEqual(await sha256(user.salt + secret), user.hash);
  if (!ok) {
    await env.DB.prepare(
      `INSERT INTO attempts (username, count, window_start) VALUES (?1, 1, ?2)
       ON CONFLICT(username) DO UPDATE SET
         count = CASE WHEN ?2 - window_start < ?3 THEN count + 1 ELSE 1 END,
         window_start = CASE WHEN ?2 - window_start < ?3 THEN window_start ELSE ?2 END`,
    )
      .bind(username, now, ATTEMPT_WINDOW_MS)
      .run();
    fail(401, 'Wrong username or password.');
  }
  await env.DB.prepare('DELETE FROM attempts WHERE username = ?').bind(username).run();
}

// TMDB endpoints the site uses. Anything else is refused.
const TMDB_PATHS =
  /^\/(configuration|trending\/movie\/week|movie\/(now_playing|upcoming|top_rated)|movie\/\d+(\/recommendations)?|discover\/movie|search\/(movie|person)|person\/\d+)$/;

/** Fetch from TMDB with the site's own key (secret TMDB_KEY), so visitors don't need one. */
async function tmdbProxy(req, env, sub, originOk) {
  if (!originOk) fail(403, 'Not allowed.');
  if (!env.TMDB_KEY) fail(503, 'TMDB key not set.');
  if (!TMDB_PATHS.test(sub)) fail(404, 'Not found.');
  const url = new URL(`https://api.themoviedb.org/3${sub}`);
  for (const [k, v] of new URL(req.url).searchParams) if (k !== 'api_key') url.searchParams.set(k, v);
  const key = env.TMDB_KEY.trim();
  const headers = { accept: 'application/json' };
  if (key.length > 40) headers.authorization = `Bearer ${key}`;
  else url.searchParams.set('api_key', key);
  const r = await fetch(url, { headers, cf: { cacheTtl: 3600, cacheEverything: true } });
  return new Response(r.body, {
    status: r.status,
    headers: { 'content-type': 'application/json', 'cache-control': r.ok ? 'public, max-age=600' : 'no-store' },
  });
}

async function route(req, env, originOk) {
  const { pathname } = new URL(req.url);
  const key = `${req.method} ${pathname}`;

  if (req.method === 'GET' && pathname.startsWith('/tmdb/')) return tmdbProxy(req, env, pathname.slice(5), originOk);

  if (key === 'GET /') return json(200, { ok: true, service: 'the-film-cabinet-sync' });

  if (key === 'POST /signup') {
    const { username, secret } = credentials(await readJson(req));
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first('n');
    if (n >= Number(env.MAX_USERS || 5)) fail(403, 'This cabinet isn’t accepting new accounts.');
    const salt = randomHex(16);
    try {
      await env.DB.prepare('INSERT INTO users (username, salt, hash, created_at) VALUES (?, ?, ?, ?)')
        .bind(username, salt, await sha256(salt + secret), Date.now())
        .run();
    } catch (e) {
      if (String(e).includes('UNIQUE')) fail(409, 'That username is taken.');
      throw e;
    }
    return json(201, await newSession(env, username));
  }

  if (key === 'POST /login') {
    const { username, secret } = credentials(await readJson(req));
    await checkPassword(env, username, secret);
    return json(200, await newSession(env, username));
  }

  if (key === 'POST /logout') {
    const { tokenHash } = await authed(req, env);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return new Response(null, { status: 204 });
  }

  if (key === 'GET /cabinet') {
    const { username } = await authed(req, env);
    const row = await env.DB.prepare('SELECT data, version, updated_at FROM cabinets WHERE username = ?').bind(username).first();
    return json(200, { username, version: row?.version || 0, updatedAt: row?.updated_at || null, data: row ? JSON.parse(row.data) : null });
  }

  if (key === 'PUT /cabinet') {
    const { username } = await authed(req, env);
    const body = await readJson(req);
    const base = Number(body.baseVersion) || 0;
    if (!body.data || typeof body.data !== 'object') fail(400, 'Invalid request.');
    const data = JSON.stringify(body.data);
    if (data.length > MAX_BYTES) fail(413, 'Your cabinet is too large to sync.');
    const now = Date.now();
    let changed = 0;
    if (base === 0) {
      const r = await env.DB.prepare('INSERT INTO cabinets (username, data, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(username) DO NOTHING')
        .bind(username, data, now)
        .run();
      changed = r.meta.changes;
    } else {
      const r = await env.DB.prepare('UPDATE cabinets SET data = ?, version = version + 1, updated_at = ? WHERE username = ? AND version = ?')
        .bind(data, now, username, base)
        .run();
      changed = r.meta.changes;
    }
    if (!changed) {
      // someone else (another device) saved first: send back the current copy to merge
      const row = await env.DB.prepare('SELECT data, version FROM cabinets WHERE username = ?').bind(username).first();
      return json(409, { version: row?.version || 0, data: row ? JSON.parse(row.data) : null });
    }
    return json(200, { version: base + 1, updatedAt: now });
  }

  if (key === 'DELETE /account') {
    const { username } = await authed(req, env);
    const { secret } = credentials({ ...(await readJson(req)), username });
    await checkPassword(env, username, secret);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM cabinets WHERE username = ?').bind(username),
      env.DB.prepare('DELETE FROM sessions WHERE username = ?').bind(username),
      env.DB.prepare('DELETE FROM attempts WHERE username = ?').bind(username),
      env.DB.prepare('DELETE FROM users WHERE username = ?').bind(username),
    ]);
    return new Response(null, { status: 204 });
  }

  fail(404, 'Not found.');
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cors = allowed.includes(origin)
      ? {
          'access-control-allow-origin': origin,
          'access-control-allow-headers': 'authorization, content-type',
          'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'access-control-max-age': '86400',
          vary: 'origin',
        }
      : { vary: 'origin' };

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    let res;
    try {
      res = await route(req, env, allowed.includes(origin));
    } catch (e) {
      if (e instanceof HttpError) res = json(e.status, { error: e.message });
      else {
        console.error(e);
        res = json(500, { error: 'Something went wrong on the sync server.' });
      }
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
