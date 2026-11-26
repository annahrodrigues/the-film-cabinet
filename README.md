# The Film Cabinet

A private film archive with an old-archive look: discover films, log what you've watched in a diary, keep a watchlist, rate and favorite.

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

## How it works

- Film data comes from [TMDB](https://www.themoviedb.org). On first launch the app asks for a free API key (Settings → API on the TMDB website).
- Your records and the key live **only in the browser's `localStorage`**. There is no server and no account. Use the backup to move between devices.

## Running locally

```bash
npm install
npm run dev
```

## Deployment

Every push to `main` builds the app and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

---

This product uses the TMDB API but is not endorsed or certified by TMDB.
