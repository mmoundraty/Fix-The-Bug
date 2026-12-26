'use client';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

/** A number that runs to its new value. Gains wait a moment, so they land together with the coins. */
export function Counter({ value, format, className, delay = 430 }: { value: number; format: (n: number) => string; className?: string; delay?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const [first] = useState(() => format(value));
  useEffect(() => {
    const from = shown.current;
    const write = (n: number) => {
      shown.current = n;
      el.current!.textContent = format(n);
    };
    if (from === value || prefersReducedMotion()) return write(value);
    const start = performance.now() + (value > from ? delay : 0);
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 480));
      write(t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, format, delay]);
  return <span ref={el} className={className}>{first}</span>;
}
