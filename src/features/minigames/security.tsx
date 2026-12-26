'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { EFFECTS } from '@/game/config/equipment';
import { type SecuritySolution, type SecuritySpec, headStart, joined } from '@/game/puzzles/security';
import { audio, ladder } from '@/lib/audio';
import { startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion, unseen } from '@/lib/motion';
import css from './security.module.css';
import type { MinigameProps } from './types';

/** Drawing units per cell. The cable runs through the shackles, a little above the middle. */
const UNIT = 100;
const HOLE = 40;
/** How far the hand has to be from the middle of a lock, in cells, before the line moves on or steps back. */
const ONWARD = 0.6;
const BACK = 0.68;
const RUST = ['#ab4a38', '#742f34', '#e88148'];
const BOW = 'M36 54V33A14 14 0 0 1 64 33V54';

const Padlock = () => (
  <svg viewBox="0 -3 100 100" aria-hidden>
    <g className={css.shackle} fill="none">
      <path d={BOW} stroke="var(--iron-dark)" strokeWidth="11" />
      <path d={BOW} stroke="var(--iron)" strokeWidth="6.5" />
    </g>
    <rect x="25" y="49" width="50" height="39" rx="8" fill="var(--dark)" />
    <rect x="25" y="47" width="50" height="33" rx="8" fill="var(--light)" />
    <rect x="25" y="49.5" width="50" height="30.5" rx="8" fill="var(--body)" />
    <path d="M50 56a5.5 5.5 0 0 1 2.8 10.2V73h-5.6v-6.8A5.5 5.5 0 0 1 50 56z" fill="var(--key)" />
    <path className={css.rust} d="M29 53h5v5h-5zM34 58h5v5h-5zM64 67h6v5h-6zM60 72h5v5h-5z" />
  </svg>
);

/** A field of open padlocks. Pull the cable through all of them in one go; each one snaps shut around it. */
export function SecurityGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<SecuritySpec, SecuritySolution>) {
  const { cols, rows, gaps, walls, route } = spec;
  /** Cells the cable passes, in order. */
  const [line, setLine] = useState(() => route.slice(0, headStart(spec, equipment)));
  const [begin] = useState(line.length);
  const [solved, setSolved] = useState(false);
  const path = useRef(line);
  const field = useRef<HTMLDivElement>(null);
  const loose = useRef<SVGGElement>(null);
  const grip = useRef<SVGGElement>(null);
  const master = useRef<HTMLDivElement>(null);
  const speech = useRef<HTMLParagraphElement>(null);
  const locks = useRef<(HTMLElement | null)[]>([]);
  const over = useRef(false);
  const busy = useRef(false);
  const frame = useRef(0);
  const bumped = useRef('');
  /** Where the loose end is, in drawing units. */
  const end = useRef({ x: 0, y: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onward = ONWARD - (EFFECTS.magnet[equipment.mouse]! - 1) * 0.11;

  const node = (c: number) => ({ x: ((c % cols) + 0.5) * UNIT, y: Math.floor(c / cols) * UNIT + HOLE });
  const trace = (cells: readonly number[]) => `M${cells.map((c) => `${node(c).x} ${node(c).y}`).join('L')}`;
  const beside = (c: number, dx: number, dy: number) => {
    const x = (c % cols) + dx;
    const y = Math.floor(c / cols) + dy;
    return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
  };
  const canEnter = (from: number, to: number) => to >= 0 && !gaps.includes(to) && joined(spec, from, to) && (!path.current.includes(to) || to === path.current.at(-2));

  const burst = (el: Element, options: Parameters<typeof fx.burst>[2]) => {
    const r = el.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, options);
  };
  const later = (ms: number, run: () => void) => void timers.current.push(setTimeout(run, ms));

  /** Draws the loose end of the cable from the last lock to this point. */
  const stretch = (x: number, y: number) => {
    end.current = { x, y };
    const from = node(path.current.at(-1)!);
    loose.current!.querySelectorAll('path').forEach((p) => p.setAttribute('d', `M${from.x} ${from.y}L${x} ${y}`));
    grip.current!.setAttribute('transform', `translate(${x} ${y})`);
  };
  /** The loose end springs back to the last lock. */
  const relax = () => {
    cancelAnimationFrame(frame.current);
    const goal = node(path.current.at(-1)!);
    const dx = end.current.x - goal.x;
    const dy = end.current.y - goal.y;
    let first = 0;
    const tick = (now: number) => {
      first ||= now;
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - first) / 260);
      const left = (1 - t) ** 4 * Math.cos(t * 8);
      stretch(goal.x + dx * left, goal.y + dy * left);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  useLayoutEffect(() => {
    over.current = false;
    end.current = node(path.current.at(-1)!);
    // Open locks rattle in the wind now and then.
    const rattle = setInterval(() => {
      const open = locks.current.filter((el) => el && el.dataset.on === undefined);
      const el = open[(Math.random() * open.length) | 0];
      if (el && !document.hidden && !prefersReducedMotion()) el.firstElementChild!.animate([{ rotate: '0deg' }, { rotate: '7deg' }, { rotate: '-6deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 480 });
    }, 1300);
    const pending = timers.current;
    return () => {
      over.current = true;
      clearInterval(rattle);
      cancelAnimationFrame(frame.current);
      pending.forEach(clearTimeout);
    };
    // The field never changes while it is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    over.current = true;
    onSolve(path.current);
    // The last lock shuts like all the others. Then the wave starts.
    later(90, () => setSolved(true));
    const beat = 460 / route.length;
    path.current.forEach((c, i) =>
      later(90 + i * beat, () => {
        burst(locks.current[c]!, { count: 5, speed: 150, size: 5 });
        if (i % 3 === 0) audio.sfx('rotate_tick', { gain: 0.6, pitch: ladder(Math.floor(i / 3)) });
      }),
    );
    later(620, () => {
      audio.sfx('lock', { pitch: -5 });
      audio.sfx('test_pass', { pitch: 12, gain: 0.45 });
      burst(master.current!, { count: 24, speed: 260, size: 6 });
    });
  };
  const change = (next: number[]) => {
    const before = path.current.length;
    path.current = next;
    setLine(next);
    onProgress(Math.max(0, next.length - begin) / (route.length - begin));
    speech.current!.textContent = `${route.length - next.length} locks open`;
    if (next.length > before) {
      audio.sfx('lock', { pitch: ladder(Math.floor((next.length / route.length) * 10)), gain: 0.62 });
      burst(locks.current[next.at(-1)!]!, { count: 6, colors: RUST, speed: 150, size: 5 });
    } else audio.sfx(before - next.length > 1 ? 'slide' : 'drop', { gain: 0.6 });
    if (next.length === route.length) finish();
  };
  /** Runs into a wall. It holds. */
  const bump = (from: number, to: number) => {
    const id = [from, to].sort((a, b) => a - b).join('-');
    if (bumped.current === id) return;
    bumped.current = id;
    const wall = field.current!.querySelector(`[data-wall="${id}"]`);
    if (!wall) return;
    audio.sfx('drop', { gain: 0.5, pitch: -4 });
    const push = Math.abs(to - from) === 1 ? [`${(to - from) * 5}px 0`, `${(from - to) * 2}px 0`] : [`0 ${Math.sign(to - from) * 5}px`, `0 ${Math.sign(from - to) * 2}px`];
    nudge(wall, [{ translate: '0 0' }, { translate: push[0]! }, { translate: push[1]! }, { translate: '0 0' }], { duration: 170 });
  };
  /** Moves the end of the line one lock towards the hand. Says whether it could. */
  const step = (dx: number, dy: number, far: number): boolean => {
    const from = path.current.at(-1)!;
    const to = beside(from, dx, dy);
    const back = to === path.current.at(-2);
    if (far < (back ? BACK : onward)) return false;
    if (!canEnter(from, to)) return bump(from, to), false;
    bumped.current = '';
    change(back ? path.current.slice(0, -1) : [...path.current, to]);
    return true;
  };
  /** `u` and `v` are the hand in cells from the top left. */
  const follow = (u: number, v: number) => {
    for (let moved = true; moved && !over.current; ) {
      const from = path.current.at(-1)!;
      const du = u - (from % cols) - 0.5;
      const dv = v - Math.floor(from / cols) - 0.5;
      const across = () => step(Math.sign(du), 0, Math.abs(du));
      const down = () => step(0, Math.sign(dv), Math.abs(dv));
      // The main direction first. If that way is blocked, the other one may still go around.
      moved = Math.abs(du) > Math.abs(dv) ? across() || down() : down() || across();
    }
    const from = path.current.at(-1)!;
    const { x, y } = node(from);
    const dx = u * UNIT - x;
    const dy = v * UNIT - y;
    const room = (to: number) => (canEnter(from, to) ? 64 : 24);
    const [mx, my] = [room(beside(from, Math.sign(dx), 0)), room(beside(from, 0, Math.sign(dy)))];
    stretch(x + Math.max(-mx, Math.min(mx, dx)), y + Math.max(-my, Math.min(my, dy)));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button > 0 || over.current || busy.current) return;
    // Measured every time: the page can scroll in the middle of a long stroke.
    const at = (x: number, y: number) => {
      const box = field.current!.getBoundingClientRect();
      const size = box.width / cols;
      return [(x - box.left) / size, (y - box.top) / size] as const;
    };
    const [u, v] = at(e.clientX, e.clientY);
    const c = Math.max(0, Math.min(rows - 1, Math.floor(v))) * cols + Math.max(0, Math.min(cols - 1, Math.floor(u)));
    if (gaps.includes(c)) return;
    cancelAnimationFrame(frame.current);
    const known = path.current.indexOf(c);
    const tip = node(path.current.at(-1)!);
    // A press right beside the grip means the grip, so a clumsy finger never throws the line away.
    if (Math.hypot(u * UNIT - tip.x, v * UNIT - tip.y) < 0.8 * UNIT) audio.sfx('grab');
    else if (known >= 0) change(path.current.slice(0, known + 1));
    else change(joined(spec, path.current.at(-1)!, c) ? [...path.current, c] : [c]);
    busy.current = true;
    field.current!.dataset.held = '';
    follow(u, v);
    startDrag(e, {
      onMove({ x, y }) {
        if (!over.current) follow(...at(x, y));
      },
      onEnd() {
        busy.current = false;
        delete field.current!.dataset.held;
        relax();
      },
    });
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    // Starting over leads back to the lock from which it can certainly be done.
    const undo = { Backspace: path.current.slice(0, -1), Escape: route.slice(0, begin) }[e.key];
    if (over.current || busy.current || (!way && !undo) || (undo && (!undo.length || trace(undo) === trace(path.current)))) return;
    e.preventDefault();
    e.stopPropagation();
    if (way) step(way[0]!, way[1]!, 1);
    else change(undo!);
    bumped.current = '';
    relax();
  };

  const cable = trace(line);
  const start = node(line[0]!);
  const home = node(route[begin - 1]!);
  return (
    <div className={css.bench} data-compact={compact || undefined} data-solved={solved || undefined} style={{ '--cols': cols, '--rows': rows, '--beat': `${460 / route.length}ms` } as React.CSSProperties}>
      <div
        ref={field}
        className={css.field}
        data-field
        tabIndex={0}
        role="application"
        aria-label={`Field of ${cols} by ${rows} with ${route.length} locks. Draw the line with the arrow keys, Backspace steps back, Escape starts over.`}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: cols * rows }, (_, c) => (gaps.includes(c) ? <i key={c} /> : <i key={c} className={css.tile} data-on={line.includes(c) || undefined} style={{ '--i': line.indexOf(c) } as React.CSSProperties} />))}
        <svg className={css.cable} viewBox={`0 0 ${cols * UNIT} ${rows * UNIT}`} aria-hidden>
          {[cable, null].map((d, i) => (
            <g key={i} ref={d === null ? loose : undefined}>
              <path d={d ?? undefined} transform="translate(0 4)" />
              <path d={d ?? undefined} />
              <path d={d ?? undefined} transform="translate(0 -3)" />
            </g>
          ))}
          <path className={css.pulse} d={cable} pathLength={100} />
          <rect className={css.anchor} x={start.x - 12} y={start.y - 12} width="24" height="24" rx="5" />
        </svg>
        {walls.map(([a, b]) => (
          <b key={`${a}-${b}`} data-wall={`${a}-${b}`} className={b - a === 1 ? css.upright : css.lying} style={{ '--x': b % cols, '--y': Math.floor(b / cols) } as React.CSSProperties} />
        ))}
        {Array.from({ length: cols * rows }, (_, c) =>
          gaps.includes(c) ? null : (
            <span
              key={c}
              ref={(el) => void (locks.current[c] = el)}
              className={css.lock}
              data-lock={c}
              data-on={line.includes(c) || undefined}
              style={{ '--x': c % cols, '--y': Math.floor(c / cols), '--i': line.indexOf(c) } as React.CSSProperties}
            >
              <Padlock />
            </span>
          ),
        )}
        <svg className={css.top} viewBox={`0 0 ${cols * UNIT} ${rows * UNIT}`} aria-hidden>
          <g ref={grip} transform={`translate(${home.x} ${home.y})`}>
            <g className={css.grip}>
              <circle r="17" cy="4.5" />
              <circle r="17" cy="-1.5" />
              <circle r="17" />
              <path d="M0-12l5 5.5h-10zM0 12l5-5.5h-10zM-12 0l5.5 5v-10zM12 0l-5.5 5v-10z" />
            </g>
          </g>
        </svg>
      </div>
      <div ref={master} className={css.master}>
        <svg viewBox="0 0 120 84" aria-hidden>
          <path d="M26 90V46A34 34 0 0 1 94 46V90" />
          <path d="M26 90V46A34 34 0 0 1 94 46V90" />
        </svg>
        <div className={css.body}>
          <p>
            <strong>{route.length - line.length}</strong>
          </p>
          <span>open</span>
        </div>
      </div>
      <p ref={speech} className="sr-only" aria-live="polite" />
    </div>
  );
}
