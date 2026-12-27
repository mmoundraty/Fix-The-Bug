/** Whether a key belongs to a text field, or to a dialog that `el` is not part of. For listeners on the window. */
export function meantForOthers(e: KeyboardEvent, el: Element | null = null): boolean {
  // With the focus nowhere in particular, an open dialog still comes first. One that is covered is inert.
  const owner = (e.target as Element).closest?.('input,textarea,[role=dialog]') ?? document.querySelector('[role=dialog]:not([inert], [inert] *)');
  return !!owner && !owner.contains(el);
}
