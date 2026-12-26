/** True when the player (or their OS) asked for less motion. The settings store keeps the attribute up to date. */
export const prefersReducedMotion = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';

/** A shake, a hop, a bump: a short gesture that says something. With less motion it fades for a moment instead, so that nothing goes unsaid. */
export function nudge(el: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions): void {
  el?.animate(prefersReducedMotion() ? [{}, { opacity: 0.5 }, {}] : frames, options);
}

/** Nobody can see this element: the tab is hidden, or a screen on top has made its surroundings inert. Loops and sounds rest. */
export const unseen = (el: Element | null | undefined) => document.hidden || !!el?.closest('[inert]');
