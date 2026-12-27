import { type RefObject, useEffect, useState } from 'react';

/** Moves the focus into something that opened on top, and back to where it was when that closes. */
export function useFocus(el: RefObject<HTMLElement | null>): void {
  // Looked up while drawing: by the time effects run, something inside may have taken the focus already.
  const [before] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)));
  useEffect(() => {
    // Such as the first field of a form.
    if (!el.current?.contains(document.activeElement)) el.current?.focus({ preventScroll: true });
    return () => {
      // Unless the player closed it by pressing something else. Then the focus belongs there.
      if (document.activeElement === document.body) before?.focus();
    };
  }, [el, before]);
}
