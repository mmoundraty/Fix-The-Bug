import { useEffect, useRef } from 'react';
import { unseen } from './motion';

const BEAT = 1000 / 12;
/**
 * Moves every endless CSS loop inside an element on one shared beat. Left alone, dozens of little loops each step at
 * their own moment and every step repaints the screen: hundreds of times a second with a full team. On the beat it is
 * twelve. The bug in the player's hands is left out, that one should be smooth.
 */
export function useBeat<T extends Element>(still = false) {
  const room = useRef<T>(null);
  useEffect(() => {
    if (still) return;
    const ours = new WeakMap<Animation, boolean>();
    let last = performance.now();
    const beat = setInterval(() => {
      const now = performance.now();
      const passed = now - last;
      last = now;
      if (unseen(room.current)) return;
      for (const loop of room.current?.getAnimations({ subtree: true }) ?? []) {
        const effect = loop.effect as KeyframeEffect | null;
        // Asking about an animation or pausing it makes the browser bring all styles up to date, so only once each.
        if (!ours.has(loop)) ours.set(loop, effect?.getTiming().iterations === Infinity && !effect.target?.closest('[data-state="open"]') && (loop.pause(), true));
        if (ours.get(loop)) loop.currentTime = Number(loop.currentTime) + passed;
      }
    }, BEAT);
    return () => clearInterval(beat);
  }, [still]);
  return room;
}
