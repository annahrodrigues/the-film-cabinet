import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { NeedsKey } from './components/KeyForm';
import { StoreProvider } from './lib/store';
import { LangProvider, t } from './lib/i18n';
import { SyncProvider } from './lib/sync';
import Account from './pages/Account';
import Cabinet from './pages/Cabinet';
import Discover from './pages/Discover';
import Film from './pages/Film';
import Home from './pages/Home';
import Person from './pages/Person';
import Search from './pages/Search';
import Settings from './pages/Settings';
import './styles.css';
import './lib/install';

// Offline support and installability (only in the published build)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* the site still works without it */
    });
  });
}

const tmdb = (el) => <NeedsKey>{el}</NeedsKey>;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LangProvider>
    <StoreProvider>
      <SyncProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={tmdb(<Home />)} />
            <Route path="discover" element={tmdb(<Discover />)} />
            <Route path="search" element={tmdb(<Search />)} />
            <Route path="film/:id" element={tmdb(<Film />)} />
            <Route path="person/:id" element={tmdb(<Person />)} />
            <Route path="cabinet" element={<Cabinet />} />
            <Route path="settings" element={<Settings />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<p className="empty">{t('This drawer doesn’t exist.')}</p>} />
          </Route>
        </Routes>
      </HashRouter>
      </SyncProvider>
    </StoreProvider>
    </LangProvider>
  </React.StrictMode>,
);
