'use client';
import { useLayoutEffect, useRef } from 'react';
import { Icon } from '@/components/icons';
import { HIGHEST, LOWEST } from '@/game/puzzles/test_failure';
import { audio } from '@/lib/audio';
import { springTo, startDrag } from '@/lib/drag';
import { prefersReducedMotion } from '@/lib/motion';
import css from './test_failure.module.css';

/** How far the hand travels per number, in px. The ribs of the drum repeat at the same distance. */
const STEP = 24;
const inside = (v: number) => Math.max(LOWEST, Math.min(HIGHEST, v));

interface DialProps {
  name: string;
  hue: string;
  value: number;
  locked: boolean;
  /** How strongly a value attracts a dial that is let go near it, in numbers. */
  pull: (value: number) => number;
  onTurn: (value: number) => void;
  onHold: (held: boolean) => void;
}

/** A thumbwheel set into a line of code. Drag it sideways, flick it, or use the arrow keys. */
export function Dial({ name, hue, value, locked, pull, onTurn, onHold }: DialProps) {
  const drum = useRef<HTMLElement>(null);
  const frame = useRef(0);
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);
  useLayoutEffect(() => {
    if (locked) void springTo(drum.current!, 'none', { ms: 120 });
  }, [locked]);

  /** Any position between two numbers. The drum hangs in every notch and skips to the next; past the end it only gives a little. */
  const turn = (to: number) => {
    const el = drum.current;
    if (!el || el.closest('[data-solved]')) return;
    const at = inside(to);
    const off = at - Math.round(at);
    const over = to - at;
    el.style.transform = `translateX(${(Math.sign(off) * (Math.abs(off) * 2) ** 1.6 * 0.5 + (over / (1 + Math.abs(over))) * 0.4) * STEP}px)`;
    onTurn(Math.round(at));
  };

  const grab = (e: React.PointerEvent) => {
    if (locked || e.button > 0) return;
    cancelAnimationFrame(frame.current);
    onHold(true);
    audio.sfx('grab', { gain: 0.6 });
    startDrag(e, {
      onMove: ({ dx }) => turn(value + dx / STEP),
      onEnd({ dx, vx }, cancelled) {
        onHold(false);
        // A quick flick keeps it rolling for up to three more numbers.
        const want = inside(value + dx / STEP + (Math.abs(vx) > 380 ? Math.max(-3, Math.min(3, (vx / STEP) * 0.06)) : 0));
        const cost = (v: number) => Math.abs(v - want) - pull(v);
        const near = [-1, 0, 1].map((k) => inside(Math.round(want) + k)).sort((a, b) => cost(a) - cost(b))[0]!;
        const goal = cancelled ? value : near;
        let x = inside(value + dx / STEP);
        let last = performance.now();
        const roll = (now: number) => {
          x += (goal - x) * (1 - Math.exp((last - now) / 48));
          last = now;
          if (Math.abs(goal - x) < 0.02) return turn(goal);
          turn(x);
          frame.current = requestAnimationFrame(roll);
        };
        frame.current = requestAnimationFrame(roll);
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5, Home: -99, End: 99 }[e.key];
    if (!step || locked) return;
    e.preventDefault();
    cancelAnimationFrame(frame.current);
    turn(inside(value + step));
    if (!prefersReducedMotion()) drum.current!.animate([{ transform: `translateX(${step > 0 ? -STEP : STEP}px)` }, { transform: 'none' }], { duration: 90, easing: 'ease-out' });
  };

  return (
    <div className={css.pair}>
      <span className={css.prop} style={{ color: hue }}>{name}<i>:</i></span>
      <div
        role="slider"
        tabIndex={locked ? -1 : 0}
        className={css.wheel}
        style={{ '--hue': hue } as React.CSSProperties}
        data-dial={name}
        data-locked={locked ? '' : undefined}
        aria-label={name}
        aria-valuemin={LOWEST}
        aria-valuemax={HIGHEST}
        aria-valuenow={value}
        aria-disabled={locked}
        onPointerDown={grab}
        onKeyDown={onKeyDown}
      >
        <span className={css.well}><i ref={drum} className={css.drum} /></span>
        <span className={css.arrow} data-side="left"><Icon name="arrow_left" size={16} /></span>
        <span className={css.arrow} data-side="right"><Icon name="arrow_right" size={16} /></span>
        <span className={css.window}><b key={value}>{value}</b></span>
      </div>
    </div>
  );
}
