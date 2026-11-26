import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { NeedsKey } from './components/KeyForm';
import { StoreProvider } from './lib/store';
import Cabinet from './pages/Cabinet';
import Discover from './pages/Discover';
import Film from './pages/Film';
import Home from './pages/Home';
import Person from './pages/Person';
import Search from './pages/Search';
import Settings from './pages/Settings';
import './styles.css';

const tmdb = (el) => <NeedsKey>{el}</NeedsKey>;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={tmdb(<Home />)} />
            <Route path="descobrir" element={tmdb(<Discover />)} />
            <Route path="busca" element={tmdb(<Search />)} />
            <Route path="filme/:id" element={tmdb(<Film />)} />
            <Route path="pessoa/:id" element={tmdb(<Person />)} />
            <Route path="gabinete" element={<Cabinet />} />
            <Route path="ajustes" element={<Settings />} />
            <Route path="*" element={<p className="empty">Esta gaveta não existe.</p>} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  </React.StrictMode>,
);
