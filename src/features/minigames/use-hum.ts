import { type RefObject, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { audio, type LoopHandle } from '@/lib/audio';
import { unseen } from '@/lib/motion';

/** The sound of a machine that keeps running, from 0 to 1. Falls silent while nobody can see the machine. */
export function useHum(machine: RefObject<Element | null>, level: number): void {
  const hum = useRef<LoopHandle>(null);
  const tune = useEffectEvent(() => hum.current?.set(unseen(machine.current) ? 0 : level));
  useLayoutEffect(() => {
    const running = (hum.current = audio.loop('run'));
    // Asked again and again, because sound often wakes up, or is switched back on, long after the machine has started.
    const beat = setInterval(tune, 250);
    return () => {
      clearInterval(beat);
      running.stop();
    };
  }, []);
  useLayoutEffect(() => tune(), [level]);
}
