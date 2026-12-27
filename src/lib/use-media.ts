import { useCallback, useSyncExternalStore } from 'react';

/** Follows a media query. False on the server. */
export function useMedia(query: string): boolean {
  // A new function would make React listen all over again after every render.
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
/** Phones and narrow windows: one column, navigation at the bottom. */
export const COMPACT = '(max-width: 760px)';
