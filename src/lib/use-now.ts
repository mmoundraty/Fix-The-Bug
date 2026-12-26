import { useEffect, useState } from 'react';
import { serverNow } from '@/stores/game';

/** The server's clock, refreshed every `ms` while the page is visible. For things that move slowly. */
export function useNow(ms = 500): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && setNow(serverNow()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
