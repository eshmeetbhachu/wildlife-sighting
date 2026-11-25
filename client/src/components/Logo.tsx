import { Link } from 'react-router';

export function Logo() {
  return (
    <Link
      to="/"
      aria-label="Wildlife Map"
      className="flex items-center gap-2 font-semibold tracking-tight"
    >
      <svg viewBox="0 0 24 24" className="size-6 text-accent" fill="currentColor" aria-hidden>
        <path d="M20 3c-7.5 0-13 3.6-14.6 9.4-.6 2.1-.4 4.3.5 6.1L3.3 21.1l1.4 1.4 2.6-2.6c1.8.9 4 1.1 6.1.5C19.2 18.8 21 12.9 21 4V3h-1Zm-6.6 15.5c-1.6.5-3.3.3-4.6-.4l6.9-6.9-1.4-1.4-6.9 6.9c-.7-1.3-.9-3-.4-4.6C8.4 7.6 12.6 5.1 19 5c-.1 6.4-2.2 11.9-5.6 13.5Z" />
      </svg>
      <span className="hidden sm:inline">Wildlife Map</span>
    </Link>
  );
}
