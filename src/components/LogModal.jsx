import { useState } from 'react';
import { useStore } from '../lib/store';
import { todayISO, yearOf } from '../lib/utils';
import { Poster } from './FilmCard';
import Modal from './Modal';
import StarRating from './StarRating';
import Icon from './Icon';
import { t } from '../lib/i18n';

/** Diary entry card (new or edit). */
export default function LogModal({ film, entry, onClose }) {
  const store = useStore();
  const saved = store.films[film.id];
  const hasPrior = store.diary.some((e) => e.filmId === film.id);
  const [date, setDate] = useState(entry?.date || todayISO());
  const [rating, setRating] = useState(entry ? entry.rating : saved?.rating ?? null);
  const [review, setReview] = useState(entry?.review || '');
  const [rewatch, setRewatch] = useState(entry ? entry.rewatch : hasPrior);
  const [favorite, setFavorite] = useState(!!saved?.favorite);

  const save = (e) => {
    e.preventDefault();
    if (entry) {
      store.updateEntry(entry.id, { date, rating, review, rewatch });
      const latest = store.diary.filter((x) => x.filmId === film.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      if (latest?.id === entry.id && rating != null) store.setRating(film, rating);
      if (favorite !== !!saved?.favorite) store.toggleFavorite(film);
    } else {
      store.addEntry(film, { date, rating, review, rewatch, favorite });
    }
    onClose();
  };

  return (
    <Modal title={entry ? t('Edit entry') : t('Log to diary')} onClose={onClose} className="index-card">
      <form className="log-form" onSubmit={save}>
        <div className="log-film">
          <Poster path={film.poster_path} title={film.title} size="w185" className="thumb" />
          <div>
            <p className="log-title">{film.title}</p>
            <p className="typed">{yearOf(film.release_date)}</p>
          </div>
        </div>
        <label className="field">
          <span>{t('Watched on')}</span>
          <input type="date" value={date} max={todayISO()} required onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="field">
          <span>{t('Rating')}</span>
          <div className="log-rating">
            <StarRating value={rating} onChange={setRating} size={34} />
            <button
              type="button"
              className={`heart-toggle ${favorite ? 'on' : ''}`}
              onClick={() => setFavorite((v) => !v)}
              aria-pressed={favorite}
              title={favorite ? t('Favorite') : t('Add to favorites')}
            >
              <Icon name="heart" size={26} filled={favorite} />
            </button>
          </div>
        </div>
        <label className="field">
          <span>{t('Notes / review')}</span>
          <textarea rows={6} value={review} onChange={(e) => setReview(e.target.value)} placeholder={t('What stayed with you after the lights came up?')} />
        </label>
        <label className="check">
          <input type="checkbox" checked={rewatch} onChange={(e) => setRewatch(e.target.checked)} />
          <span>{t('I’d seen it before (rewatch)')}</span>
        </label>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn primary">
            {entry ? t('Save') : t('File it in the diary')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
