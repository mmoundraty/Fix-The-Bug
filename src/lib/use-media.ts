import { useSyncExternalStore } from 'react';

/** Follows a media query. False on the server. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
/** Phones and narrow windows: one column, navigation at the bottom. */
export const COMPACT = '(max-width: 760px)';
