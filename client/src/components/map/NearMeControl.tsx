import { useState } from 'react';
import type { NearMe } from '../../lib/queries';

const RADII_KM = [1, 5, 10, 25];

type NearMeControlProps = {
  value: NearMe | null;
  onChange: (value: NearMe | null) => void;
};

// asks the browser for the user's position; it is only used for the search, never saved
export function NearMeControl({ value, onChange }: NearMeControlProps) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function locate() {
    if (!navigator.geolocation) {
      setError('Your browser cannot share its location');
      return;
    }

    setLocating(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({ center: { lat: pos.coords.latitude, lng: pos.coords.longitude }, radiusKm: 5 });
      },
      () => {
        setLocating(false);
        setError('Location permission was denied');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const cardClass = 'rounded-xl border border-line bg-surface p-2 text-sm shadow-lg';

  if (!value) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          onClick={locate}
          disabled={locating}
          className={`${cardClass} flex items-center gap-2 px-3 font-medium hover:bg-accent-soft disabled:opacity-60`}
        >
          <span aria-hidden>◎</span>
          {locating ? 'Finding you…' : 'Near me'}
        </button>
        {error && <p className={`${cardClass} text-xs text-danger`}>{error}</p>}
      </div>
    );
  }

  return (
    <div className={`${cardClass} flex items-center gap-1`}>
      <span className="px-1 text-xs text-muted">Within</span>
      {RADII_KM.map((km) => (
        <button
          key={km}
          aria-pressed={value.radiusKm === km}
          onClick={() => onChange({ ...value, radiusKm: km })}
          className={`rounded-lg px-2 py-1 text-xs font-medium ${
            value.radiusKm === km ? 'bg-accent text-accent-ink' : 'hover:bg-accent-soft'
          }`}
        >
          {km} km
        </button>
      ))}
      <button
        onClick={() => onChange(null)}
        aria-label="Stop searching near me"
        className="ml-1 rounded-lg px-2 py-1 text-muted hover:bg-accent-soft"
      >
        ✕
      </button>
    </div>
  );
}
