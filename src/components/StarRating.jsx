import { useState } from 'react';
import { t, tn } from '../lib/i18n';

/** Rating from 0.5 to 5 stars. Clicking the current value clears it. */
export default function StarRating({ value, onChange, size = 30, readOnly = false }) {
  const [hover, setHover] = useState(null);
  const shown = hover ?? value ?? 0;
  return (
    <div
      className={`stars${readOnly ? ' ro' : ''}`}
      style={{ '--s': `${size}px` }}
      onMouseLeave={() => setHover(null)}
      role={readOnly ? 'img' : 'group'}
      aria-label={value ? t('{n} out of 5 stars', { n: value }) : t('No rating')}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = shown >= i ? 100 : shown >= i - 0.5 ? 50 : 0;
        return (
          <span className="star" key={i}>
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: `${fill}%` }}>
              ★
            </span>
            {!readOnly && (
              <>
                <button
                  type="button"
                  className="half l"
                  aria-label={t('{n} stars', { n: i - 0.5 })}
                  onMouseEnter={() => setHover(i - 0.5)}
                  onFocus={() => setHover(i - 0.5)}
                  onBlur={() => setHover(null)}
                  onClick={() => onChange(value === i - 0.5 ? null : i - 0.5)}
                />
                <button
                  type="button"
                  className="half r"
                  aria-label={tn(i, '{n} star', '{n} stars')}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => onChange(value === i ? null : i)}
                />
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}
