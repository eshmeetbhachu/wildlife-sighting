import { useSyncExternalStore } from 'react';

// true while the media query matches, e.g. useMediaQuery('(min-width: 1024px)')
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}
