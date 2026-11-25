import { useEffect } from 'react';

const SITE_TITLE = 'Wildlife Sighting Map';

// sets the browser tab title, e.g. "Sambar · Wildlife Map", and puts the site name back on leaving.
// pass undefined while the page is still loading its data
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Wildlife Map` : SITE_TITLE;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [title]);
}
