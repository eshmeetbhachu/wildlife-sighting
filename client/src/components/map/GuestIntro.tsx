import { useState } from 'react';
import { Link } from 'react-router';

const DISMISSED_KEY = 'guest-intro-dismissed';

// storage can be blocked (private mode), in that case the card simply shows again next visit
function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function GuestIntro() {
  const [hidden, setHidden] = useState(wasDismissed);

  if (hidden) return null;

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative rounded-2xl border border-line bg-surface p-4 pr-10 shadow-lg">
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute top-2 right-2 rounded-lg px-2 py-1 text-muted hover:bg-accent-soft"
      >
        ✕
      </button>
      <p className="font-semibold">Spot it. Share it. Name it.</p>
      <p className="mt-1 text-sm text-muted">
        Log the wildlife you see around you and let the community help identify it.
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Link
          to="/signup"
          className="inline-block rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Sign up
        </Link>
        <Link to="/about" className="text-sm font-medium text-accent hover:underline">
          How it works
        </Link>
      </div>
    </div>
  );
}
