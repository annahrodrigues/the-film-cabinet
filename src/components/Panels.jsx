import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { useSync } from '../lib/sync';
import { useTheme } from '../lib/theme';

/** Sidebar box with the cabinet counters. */
export function CabinetPanel() {
  const { films, diary } = useStore();
  const sync = useSync();
  const all = Object.values(films);
  const rows = [
    ['Watchlist', '/cabinet?tab=watchlist', all.filter((f) => f.watchlist).length],
    ['Watched', '/cabinet?tab=watched', all.filter((f) => f.watched).length],
    ['Favorites', '/cabinet?tab=favorites', all.filter((f) => f.favorite).length],
    ['Diary', '/cabinet', diary.length],
    ['Ratings', '/cabinet?tab=ratings', all.filter((f) => f.rating != null).length],
  ];
  return (
    <section className="panel" aria-labelledby="panel-cabinet">
      <h2 className="panel-title" id="panel-cabinet">
        My cabinet
      </h2>
      <ul className="count-list">
        {rows.map(([label, to, n]) => (
          <li key={label}>
            <Link to={to}>{label}</Link>
            <span className="num">{n}</span>
          </li>
        ))}
      </ul>
      <p className="panel-foot">
        <Link to="/cabinet?tab=stats">Stats</Link>
        <Link to="/settings">Settings</Link>
        {sync.enabled && <Link to="/account">{sync.account ? 'Account' : 'Sign in to sync'}</Link>}
      </p>
    </section>
  );
}

/** "Explore" box. Collapsible on phones, always open on wider screens. */
export function ExplorePanel({ className = '', id = 'explore' }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`panel explore ${open ? 'open' : ''} ${className}`} aria-labelledby={`${id}-title`}>
      <h2 className="panel-title" id={`${id}-title`}>
        <span className="panel-title-text">Explore</span>
        <button type="button" className="panel-toggle" aria-expanded={open} aria-controls={`${id}-links`} onClick={() => setOpen((v) => !v)}>
          Explore <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      </h2>
      <ul className="link-list" id={`${id}-links`}>
        <li>
          <Link to="/discover?by=genre">By genre</Link>
        </li>
        <li>
          <Link to="/discover?by=decade">By decade</Link>
        </li>
        <li>
          <Link to="/discover?by=country">By country</Link>
        </li>
        <li>
          <Link to="/discover?decade=classics&sort=vote_count.desc">Classics before 1980</Link>
        </li>
        <li>
          <Link to="/discover?sort=vote_average.desc">Highest rated</Link>
        </li>
      </ul>
    </section>
  );
}

const THEMES = [
  ['system', 'System'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

export function ThemeSwitch() {
  const [pref, set] = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Theme">
      <span className="meta">Theme</span>
      {THEMES.map(([v, label]) => (
        <button key={v} type="button" className="seg" aria-pressed={pref === v} onClick={() => set(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}
