import { type RefObject, useEffect } from 'react';

/** Moves the focus into something that opened on top, and back to where it was when that closes. */
export function useFocus(el: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // Something inside may have asked for it already, such as the first field of a form.
    if (!el.current?.contains(before)) el.current?.focus({ preventScroll: true });
    return () => {
      // Unless the player closed it by pressing something else. Then the focus belongs there.
      if (document.activeElement === document.body) before?.focus();
    };
  }, [el]);
}
