# The Film Cabinet

A private film archive — a 1970s film magazine with the structure of a 2000s personal portal: discover films, log what you've watched in a diary, keep a watchlist, rate and favorite.

**Live:** https://annahrodrigues.github.io/the-film-cabinet/

## Features

- **Discover**: trending, now in theaters, pre-1980 classics, recommendations based on your favorites and high ratings, plus filters by genre, decade and language.
- **Film page**: synopsis, cast, crew, trailer, where to watch, certification and similar films.
- **Track**: mark as watched, add to watchlist, favorite ♥ and rate from ½ to 5 stars.
- **Diary**: entries with date, rating, review and rewatch flag, grouped by month.
- **My Cabinet**: watched, watchlist (with a "pick tonight's film" shuffle), favorites, ratings and stats.
- **People**: filmographies for directors and actors, with "you've seen X of Y".
- **Letterboxd import**: upload the .zip exported from Letterboxd to bring in your diary, ratings, reviews, likes and watchlist.
- **Backup**: export and restore everything as JSON.
- **Account and sync**: sign in with just a username and a password to keep the same cabinet on your phone and computer. Anything saved before signing in is merged into the account.
- **English or Portuguese**: switch the interface (and film titles and synopses from TMDB) to Brazilian Portuguese with the EN / PT buttons at the top of the page, or in Settings.
- **Installable app**: add it to your phone's home screen or install it on your computer; it opens full screen and works offline for what you've already seen (`public/manifest.webmanifest`, `public/sw.js`).
- **Light and dark themes**: follows the system, or pick one manually (the choice is remembered).

## Design

The interface follows The Film Cabinet UI kit: Georgia italic for the brand and editorial titles, Arial for body text, folder-shaped tabs, underlined links, side panels with counters and labelled states such as “On your list”. Color tokens for both themes live at the top of `src/styles.css`. Layout breakpoints: up to 767 px (one column, two-column film grid), 768–1023 px (panels below the content, side by side), 1024 px and up (centered portal, max 1280 px, side panels).

## How it works

- Film data comes from [TMDB](https://www.themoviedb.org). The sync server forwards TMDB requests with the site’s own key (the `TMDB_KEY` secret, set with `npx wrangler secret put TMDB_KEY`), so visitors don’t need a key. A personal key can still be added in Settings.
- Your records and the key are saved in the browser's `localStorage`. Without an account nothing leaves the browser; when you sign in, they're also kept in your account on the sync server.

## Sync server

Sign-in and sync use a small Cloudflare Worker with a D1 database, in [`worker/`](worker/).

- The password never leaves the browser: it's turned into a key with PBKDF2, and the server stores only a salted hash of that key. Sessions are random tokens stored as hashes and expire after 180 days.
- After 10 wrong passwords, sign-in for that username pauses for 15 minutes. At most `MAX_USERS` accounts can be created (default 5).
- There's no email, so there's no password recovery. Keep a backup.

Deploying it (needs a free Cloudflare account):

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create the-film-cabinet   # put the printed database_id in wrangler.toml
npm run db:remote
npm run deploy                            # prints the worker URL
```

Then set that URL as `VITE_SYNC_URL` in `.github/workflows/deploy.yml` so the site shows sign-in. The live server is https://the-film-cabinet-sync.linguae-sync.workers.dev.

To try it locally: `npm run db:local && npm run dev` in `worker/`, and start the site with `VITE_SYNC_URL=http://localhost:8787 npm run dev`.

## Running locally

```bash
npm install
npm run dev
```

## Deployment

Every push to `main` builds the app and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

---

This product uses the TMDB API but is not endorsed or certified by TMDB.
