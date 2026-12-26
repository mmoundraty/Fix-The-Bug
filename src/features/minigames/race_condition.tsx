'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { type RaceConditionSolution, type RaceConditionSpec, type Shared, clashesIn, shove } from '@/game/puzzles/race_condition';
import { audio, ladder } from '@/lib/audio';
import { startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion, unseen } from '@/lib/motion';
import css from './race_condition.module.css';
import type { MinigameProps } from './types';

const THINGS: Record<Shared, { icon: IconName; hue: string }> = {
  file: { icon: 'file', hue: '#74b9ff' },
  cart: { icon: 'cart', hue: '#ffd35e' },
  server: { icon: 'eq_server', hue: '#ab9fff' },
  calendar: { icon: 'calendar', hue: '#66dcd4' },
  coffee: { icon: 'eq_coffee', hue: '#f3adcb' },
};
const SPARKS = ['#fff3c9', '#ffc04d', '#ff6358'];
/** The final run: when it leaves, and how long it takes to reach the deadline. */
const LEAVE = 90;
const SWEEP = 820;

/** The refactoring tool sorts out whole lanes, but leaves at least one clash. */
function prepare(spec: RaceConditionSpec, lanes: number): number[] {
  let at = spec.tasks.map((t) => t.start);
  for (let lane = 0; lane < spec.lanes && lanes > 0; lane++) {
    const next = at.map((s, i) => (spec.tasks[i]!.lane === lane ? spec.tasks[i]!.goal : s));
    const left = clashesIn(spec, next).length;
    if (!left || left >= clashesIn(spec, at).length) continue;
    at = next;
    lanes--;
  }
  return at;
}
/** Slots are notches: a wagon hangs back at each one and then skips to the next. */
const notched = (x: number) => {
  const off = x - Math.round(x);
  return Math.round(x) + Math.sign(off) * (Math.abs(off) * 2) ** 1.7 * 0.5;
};
const stop = (el: Element | null) => el?.getAnimations().forEach((a) => a.cancel());

/** Wagons on rails, one rail per worker. Slide them until nobody needs the same thing at the same time. */
export function RaceConditionGame({ spec, equipment, onProgress, onSolve }: MinigameProps<RaceConditionSpec, RaceConditionSolution>) {
  const { tasks, lanes, deadline } = spec;
  const [first] = useState(() => prepare(spec, EFFECTS.assist[equipment.refactor_tool]!));
  const [pairs] = useState(() => tasks.flatMap((one, a) => tasks.flatMap((two, b) => (b > a && one.uses === two.uses && one.lane !== two.lane ? [[a, b] as const] : []))));
  const [solved, setSolved] = useState(false);
  /** Start slots since the last release, and what is drawn right now (in between two slots during a drag). */
  const starts = useRef(first);
  const drawn = useRef(first);
  const holding = useRef(false);
  const yard = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLElement | null)[]>([]);
  const bands = useRef<(HTMLElement | null)[]>([]);
  /** Two per pair: the burning part of either wagon. */
  const burns = useRef<(HTMLElement | null)[]>([]);
  const magnet = EFFECTS.magnet[equipment.mouse]!;

  /** The only place that positions anything, so a drag never waits for React. */
  const paint = (at: readonly number[]) => {
    if (!yard.current) return; // the bench was closed in the middle of a drag
    drawn.current = [...at];
    const clashing = new Set<number>();
    pairs.forEach(([a, b], p) => {
      const from = Math.max(at[a]!, at[b]!);
      const to = Math.min(at[a]! + tasks[a]!.length, at[b]! + tasks[b]!.length);
      const hot = to - from > 0.1;
      if (hot) clashing.add(a).add(b);
      for (const [el, start, length] of [[bands.current[p]!, 0, deadline], [burns.current[p * 2]!, at[a]!, tasks[a]!.length], [burns.current[p * 2 + 1]!, at[b]!, tasks[b]!.length]] as const) {
        el.toggleAttribute('data-hot', hot);
        if (hot) el.style.clipPath = `inset(0 ${(1 - (to - start) / length) * 100}% 0 ${((from - start) / length) * 100}%)`;
      }
    });
    tasks.forEach((_, i) => {
      rows.current[i]!.style.setProperty('--at', String(at[i]));
      rows.current[i]!.toggleAttribute('data-clash', clashing.has(i));
    });
  };
  /** The same news for screen readers, once things stand still. */
  const tell = (at: readonly number[]) =>
    tasks.forEach((_, i) => {
      const button = rows.current[i]!.querySelector('button')!;
      button.setAttribute('aria-valuenow', String(at[i]));
      button.setAttribute('aria-valuetext', `starts at ${at[i]}${rows.current[i]!.hasAttribute('data-clash') ? ', clashes' : ''}`);
    });
  useLayoutEffect(() => {
    paint(first);
    tell(first);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once: from here on only drags move things

  /** While a task is held, everything that needs the same thing throws a beam across the lanes: those hours are taken. */
  const light = (i: number | null) =>
    tasks.forEach((t, k) => {
      const mine = i === null ? null : tasks[i]!;
      rows.current[k]!.toggleAttribute('data-held', k === i);
      rows.current[k]!.toggleAttribute('data-busy', !!mine && t.uses === mine.uses && t.lane !== mine.lane);
      rows.current[k]!.toggleAttribute('data-idle', !!mine && k !== i && t.uses !== mine.uses);
    });

  /** Where a moment in a lane is on screen. */
  const spot = (slot: number, lane: number) => {
    const r = yard.current!.getBoundingClientRect();
    return { x: r.left + (slot / deadline) * r.width, y: r.top + ((lane + 0.5) / lanes) * r.height };
  };
  const pan = (slot: number) => (slot / deadline) * 1.2 - 0.6;

  const settle = (at: number[]) => {
    const before = clashesIn(spec, starts.current);
    const after = clashesIn(spec, at);
    starts.current = at;
    paint(at);
    tell(at);
    onProgress(Math.max(0, 1 - after.length / clashesIn(spec, first).length));
    for (const { a, b, from, to } of before) {
      if (after.some((c) => c.a === a && c.b === b)) continue;
      // The place where it burned cools off.
      for (const i of [a, b]) {
        const p = spot((from + to) / 2, tasks[i]!.lane);
        fx.burst(p.x, p.y, { count: 9, colors: [THINGS[tasks[i]!.uses].hue, '#e8ebf5', '#52dc8f'], speed: 200, size: 4 });
      }
    }
    if (after.length < before.length) audio.sfx('snap', { pitch: ladder(Math.max(0, clashesIn(spec, first).length - after.length)) });
    if (after.length) return;
    setSolved(true);
    light(null);
    onSolve(at);
  };

  const grab = (e: React.PointerEvent<HTMLElement>, i: number) => {
    if (solved || holding.current || e.button > 0) return;
    const from = starts.current;
    const slot = yard.current!.getBoundingClientRect().width / deadline;
    let notch = from[i]!;
    let pushed = 0;
    let blocked = false;
    let still: ReturnType<typeof setTimeout> | undefined;
    const row = rows.current[i]!;
    const lean = (deg: number) => row.style.setProperty('--lean', `${deg}deg`);
    holding.current = true;
    yard.current!.dataset.dragging = '';
    stop(head.current);
    light(i);
    audio.sfx('grab');
    startDrag(e, {
      onMove({ dx, vx }) {
        const want = from[i]! + dx / slot;
        const at = shove(spec, from, i, notched(want));
        paint(at);
        lean(Math.max(-7, Math.min(7, vx * -0.006)));
        clearTimeout(still);
        still = setTimeout(() => lean(0), 60);
        if (Math.round(at[i]!) !== notch) audio.sfx('slide', { gain: 0.7, pitch: (notch = Math.round(at[i]!)) * 0.5 - 2, pan: pan(notch) });
        // One wagon bumps into the next, or into the end of the track.
        const moved = at.filter((x, k) => k !== i && Math.abs(x - from[k]!) > 0.02).length;
        const over = Math.abs(want - at[i]!) > 0.6;
        if (moved > pushed || (over && !blocked)) audio.sfx('drop', { gain: 0.6, pan: pan(notch) });
        if (over && !blocked && dx > 0) nudge(wall.current, [{ transform: 'none' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
        pushed = moved;
        blocked = over;
      },
      onEnd({ dx }, cancelled) {
        clearTimeout(still);
        lean(0);
        holding.current = false;
        delete yard.current!.dataset.dragging;
        light(null);
        if (cancelled) return settle(from);
        const want = from[i]! + dx / slot;
        // A better mouse would rather stop where nothing clashes, if that is close enough.
        const cost = (s: number) => Math.abs(s - want) + (clashesIn(spec, shove(spec, from, i, s)).some((c) => c.a === i || c.b === i) ? (magnet - 1) * 0.7 : 0);
        const best = Array.from({ length: deadline }, (_, s) => s).reduce((a, b) => (cost(b) < cost(a) ? b : a));
        audio.sfx('drop', { pan: pan(best) });
        settle(shove(spec, from, i, best));
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -99, End: 99 }[e.key];
    if (!step || solved || holding.current) return;
    e.preventDefault();
    stop(head.current);
    const at = shove(spec, starts.current, i, starts.current[i]! + step);
    audio.sfx('slide', { pan: pan(at[i]!) });
    settle(at);
  };

  // Layout effects throughout: their cleanup runs before the refs are gone, so no loop outlives the bench.
  // Until it is fixed the program keeps trying to run, and jams at the first clash.
  useLayoutEffect(() => {
    if (solved || prefersReducedMotion()) return;
    const el = head.current!;
    const sparks = setInterval(() => {
      const all = document.hidden ? [] : clashesIn(spec, drawn.current);
      const c = all[(Math.random() * all.length) | 0];
      if (!c) return;
      const down = Math.random() < 0.5;
      const p = spot(c.from + Math.random() * (c.to - c.from), tasks[down ? c.a : c.b]!.lane + (down ? 0.36 : -0.36));
      fx.burst(p.x, p.y, { count: 3, colors: SPARKS, angle: down ? Math.PI / 2 : -Math.PI / 2, spread: 1.3, speed: 190, size: 3.5, life: 0.4, gravity: 620 });
    }, 190);
    const run = () => {
      const [c] = clashesIn(spec, starts.current).sort((a, b) => a.from - b.from);
      if (document.hidden || holding.current || !c) return;
      const crash = (c.from + c.to) / 2;
      const x = (slot: number, px = 0) => `translateX(calc(${(slot / deadline) * 100}% + ${px}px))`;
      const jam = () => {
        for (const i of [c.a, c.b]) {
          const p = spot(crash, tasks[i]!.lane);
          fx.burst(p.x, p.y, { count: 8, colors: SPARKS, speed: 260, size: 4, life: 0.45 });
          rows.current[i]!.querySelector('button')!.animate([{ transform: 'none' }, { transform: 'translateX(5px) skewX(-5deg)' }, { transform: 'translateX(-3px) skewX(3deg)' }, { transform: 'none' }], { duration: 260 });
        }
        el.animate([{ transform: x(crash), opacity: 1 }, { transform: x(crash, -7) }, { transform: x(crash, 1) }, { transform: x(crash, -4) }, { transform: x(crash), opacity: 1 }, { transform: x(crash), opacity: 0 }], { duration: 620 });
      };
      void el.animate([{ transform: x(0), opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: x(crash), opacity: 1 }], { duration: 100 + crash * 120 }).finished.then(jam, () => {});
    };
    const beat = setInterval(run, 2800);
    const soon = setTimeout(run, 500);
    return () => {
      clearInterval(sparks);
      clearInterval(beat);
      clearTimeout(soon);
      stop(el);
    };
  }, [solved]); // eslint-disable-line react-hooks/exhaustive-deps -- everything else it reads lives in refs or never changes

  // Now it runs from start to finish, and every task gets its turn.
  useLayoutEffect(() => {
    if (!solved) return;
    if (!prefersReducedMotion()) head.current!.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(100%)', opacity: 1 }], { duration: SWEEP, delay: LEAVE, fill: 'backwards' });
    const turns = [...new Set(starts.current)].sort((a, b) => a - b);
    const timers = turns.map((s, n) => setTimeout(() => audio.sfx('test_pass', { pitch: ladder(n), gain: 0.5, pan: pan(s) }), LEAVE + (s / deadline) * SWEEP));
    timers.push(setTimeout(() => {
      const r = wall.current!.getBoundingClientRect();
      for (let k = 0; k < lanes; k++) fx.burst(r.left, r.top + ((k + 0.5) / lanes) * r.height, { count: 8, angle: Math.PI, spread: 1, speed: 260 });
      nudge(wall.current, [{ transform: 'none' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }, LEAVE + SWEEP));
    return () => timers.forEach(clearTimeout);
  }, [solved]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once, when it is solved

  return (
    <div
      className={css.stage}
      data-target="race_condition"
      data-solved={solved ? '' : undefined}
      style={{ '--slots': deadline, '--lane': `${lanes === 2 ? 84 : lanes === 3 ? 74 : 64}px`, '--sweep': `${SWEEP}ms`, '--leave': `${LEAVE}ms` } as React.CSSProperties}
    >
      <div className={css.ruler} aria-hidden>
        <span>start</span>
        <span className={css.due}><Icon name="clock" size={12} />deadline</span>
      </div>
      <div className={css.frame}>
        <div ref={yard} className={css.yard} data-yard>
          {Array.from({ length: lanes }, (_, l) => <div key={l} className={css.track} />)}
          {pairs.map(([a, b], p) => (
            <i key={p} ref={(el) => void (bands.current[p] = el)} className={css.band} style={{ '--l': tasks[a]!.lane, '--m': tasks[b]!.lane } as React.CSSProperties} />
          ))}
          {tasks.map((task, i) => (
            <div key={i} ref={(el) => void (rows.current[i] = el)} className={css.task} style={{ '--l': task.lane, '--length': task.length, '--hue': THINGS[task.uses].hue } as React.CSSProperties}>
              <i className={css.beam} />
              <button
                type="button"
                role="slider"
                className={`keycap ${css.wagon}`}
                data-task={i}
                aria-label={`${task.name}, worker ${task.lane + 1}, uses the ${task.uses}`}
                aria-valuemin={0}
                aria-valuemax={deadline - task.length}
                aria-valuenow={first[i]}
                onPointerDown={(e) => grab(e, i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && light(i)}
                onBlur={() => !holding.current && light(null)}
              >
                {pairs.map((pair, p) => pair.includes(i) && <i key={p} ref={(el) => void (burns.current[p * 2 + pair.indexOf(i)] = el)} className={css.burn} />)}
                <span className={css.face}>
                  <span className={css.icon}><Icon name={THINGS[task.uses].icon} /></span>
                  <span className={css.name}>{task.name}</span>
                </span>
              </button>
            </div>
          ))}
          <div ref={head} className={css.head} aria-hidden />
        </div>
        <div ref={wall} className={css.wall} />
      </div>
    </div>
  );
}
