/** True when the player (or their OS) asked for less motion. The settings store keeps the attribute up to date. */
export const prefersReducedMotion = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';
