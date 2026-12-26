'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { EFFECTS } from '@/game/config/equipment';
import { type SpaghettiSolution, type SpaghettiSpec, type Spot, inspect } from '@/game/puzzles/spaghetti';
import { audio, ladder } from '@/lib/audio';
import { startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { Net } from './spaghetti-net';
import css from './spaghetti.module.css';
import type { MinigameProps } from './types';

/** A dropped knot may slide this far, in board units, if that frees something. */
const SLIDE = 34;
const SAUCE = ['#d9462f', '#ff9a72', '#e8a24e'];

/** Better tools put a few knots where they belong, the most helpful ones first. Something is always left to do. */
function startingSpots({ start, tidy, strands }: SpaghettiSpec, assist: number): Spot[] {
  let at = [...start];
  const placed: number[] = [];
  while (placed.length < assist) {
    const [best] = tidy
      .flatMap((goal, k) => {
        if (placed.includes(k)) return [];
        const next = [...at];
        // Whoever is in the way takes the old place.
        const other = at.findIndex((p, i) => i !== k && Math.hypot(p[0] - goal[0], p[1] - goal[1]) < 60);
        if (other >= 0) next[other] = at[k]!;
        next[k] = goal;
        const { crossings } = inspect(strands, next);
        return crossings ? [{ k, next, crossings }] : [];
      })
      .sort((a, b) => a.crossings - b.crossings);
    if (!best) break;
    at = best.next;
    placed.push(best.k);
  }
  return at;
}

/** Knots tied together in a heap. Drag them apart until no strand crosses another. */
export function SpaghettiGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<SpaghettiSpec, SpaghettiSolution>) {
  const { strands, tidy } = spec;
  const [first] = useState(() => startingSpots(spec, EFFECTS.assist[equipment.refactor_tool]!));
  const [opening] = useState(() => inspect(strands, first));
  const [solved, setSolved] = useState(false);
  const spots = useRef(first);
  const free = useRef(opening.tangled.map((t) => !t));
  const board = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const els = useRef<(HTMLElement | null)[]>([]);
  const digits = useRef<HTMLElement>(null);
  const speech = useRef<HTMLParagraphElement>(null);
  const net = useRef<Net>(null);
  const over = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const slide = SLIDE * EFFECTS.magnet[equipment.mouse]!;

  useLayoutEffect(() => {
    const n = new Net(canvas.current!, els.current.slice(0, first.length) as HTMLElement[], first, strands);
    net.current = n;
    over.current = false;
    n.lines.forEach((l, i) => {
      l.tangled = opening.tangled[i]!;
      l.wave = l.tangled ? 1 : 0;
    });
    const measure = () => {
      const { width, height } = board.current!.getBoundingClientRect();
      n.resize(width, height);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(board.current!);
    const pending = timers.current;
    return () => {
      watch.disconnect();
      pending.forEach(clearTimeout);
      n.stop();
      over.current = true;
    };
  }, [first, opening, strands]);

  const pop = (k: number, colors?: readonly string[]) => {
    const r = els.current[k]!.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: colors ? 7 : 10, speed: 170, size: 5, ...(colors && { colors }) });
  };

  const finish = () => {
    over.current = true;
    const n = net.current!;
    setSolved(true);
    digits.current!.textContent = '0';
    onSolve(spots.current);
    audio.sfx('slide', { gain: 0.7 });
    n.solved = true;
    n.knots.forEach((knot, k) => {
      knot.held = false;
      knot.goal = tidy[k]!;
      timers.current.push(setTimeout(() => {
        knot.grow = 10;
        n.wake();
        pop(k);
      }, 430 + (tidy[k]![0] / 640) * 280));
    });
    n.wake();
  };

  /** Looks at the whole net again. Only ever called when a knot has moved. */
  const update = () => {
    if (over.current) return;
    const n = net.current!;
    const { tangled, crossings } = inspect(strands, spots.current);
    let freed = 0;
    tangled.forEach((caught, i) => {
      n.setTangled(i, caught);
      if (!caught && !free.current[i]) freed++;
      free.current[i] = !caught;
    });
    const count = free.current.filter(Boolean).length;
    els.current.slice(0, first.length).forEach((el, k) => {
      const clean = strands.every((s, i) => !s.includes(k) || free.current[i]);
      if (clean === (el!.dataset.free !== undefined)) return;
      if (clean) {
        el!.dataset.free = '';
        n.knots[k]!.grow = 7;
        pop(k, SAUCE);
      } else delete el!.dataset.free;
    });
    digits.current!.textContent = String(crossings);
    onProgress(count / strands.length);
    if (freed) audio.sfx('test_pass', { pitch: ladder(Math.min(10, count - 1)), gain: 0.34 });
    if (crossings === 0) finish();
  };
  const put = (k: number, p: Spot) => {
    spots.current = spots.current.map((q, i) => (i === k ? p : q));
    net.current!.knots[k]!.goal = p;
  };

  /** The best place to let go of a knot: right here, unless sliding a little frees something. */
  const settle = (k: number): Spot => {
    const [x, y] = spots.current[k]!;
    let best = spots.current[k]!;
    const count = (p: Spot) => inspect(strands, spots.current.map((q, i) => (i === k ? p : q))).crossings;
    let fewest = count(best);
    for (let r = 12; r <= slide && fewest > 0; r += 11)
      for (let a = 0; a < 14; a++) {
        const { x: px, y: py } = net.current!.toPx([x + Math.cos((a * Math.PI) / 7) * r, y + Math.sin((a * Math.PI) / 7) * r]);
        const p = net.current!.toBoard(px, py);
        const crossings = count(p);
        if (crossings < fewest) [best, fewest] = [p, crossings];
      }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, k: number) => {
    const n = net.current!;
    const knot = n.knots[k]!;
    if (e.button > 0 || over.current || knot.held) return;
    const el = e.currentTarget;
    const from = n.toPx([knot.x, knot.y]);
    knot.held = true;
    knot.vx = knot.vy = 0;
    el.dataset.held = '';
    audio.sfx('grab');
    n.wake();
    startDrag(e, {
      onMove({ dx, dy }) {
        if (over.current) return;
        const p = n.toBoard(from.x + dx, from.y + dy);
        [knot.x, knot.y] = p;
        put(k, p);
        n.wake();
        update();
      },
      onEnd() {
        delete el.dataset.held;
        knot.held = false;
        n.wake();
        if (over.current) return;
        audio.sfx('drop');
        put(k, settle(k));
        update();
      },
    });
  };
  const onKeyDown = (e: React.KeyboardEvent, k: number) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!move || over.current) return;
    e.preventDefault();
    e.stopPropagation();
    const n = net.current!;
    const step = e.shiftKey ? 8 : 26;
    const { x, y } = n.toPx([spots.current[k]![0] + move[0]! * step, spots.current[k]![1] + move[1]! * step]);
    put(k, n.toBoard(x, y));
    n.wake();
    update();
    speech.current!.textContent = `${digits.current!.textContent} crossings left`;
  };

  return (
    <div className={css.bench} data-compact={compact || undefined} data-solved={solved || undefined}>
      <div ref={board} className={css.board} data-board>
        <canvas ref={canvas} className={css.canvas} />
        {first.map((_, k) => (
          <button
            key={k}
            ref={(el) => void (els.current[k] = el)}
            type="button"
            className={css.knot}
            data-knot={k}
            aria-label={`Knot ${k + 1} of ${first.length}. Move it with the arrow keys.`}
            onPointerDown={(e) => onPointerDown(e, k)}
            onKeyDown={(e) => onKeyDown(e, k)}
          >
            <svg viewBox="-24 -24 48 48" aria-hidden>
              <g className={css.nest} fill="none">
                <circle r="15" cy="5" fill="#57290f" stroke="#57290f" strokeWidth="9" />
                <circle r="13" fill="#8a4a20" />
                {[74, 14, 134].map((turn) => (
                  <g key={turn} transform={`rotate(${turn})`}>
                    <ellipse rx="16.5" ry="8.5" stroke="#8a4a20" strokeWidth="8" />
                    <ellipse rx="16.5" ry="8.5" stroke="#f0b45c" strokeWidth="4.6" />
                    <path d="M-14 -4.5C-9 -9.5 9 -9.5 14 -4.5" stroke="#ffdc9c" strokeWidth="1.6" />
                  </g>
                ))}
              </g>
              <g className={css.cap}>
                <circle r="17" cy="5" fill="#1d6e42" />
                <circle r="17" cy="-1.5" fill="#b9ffd6" />
                <circle r="17" fill="#52dc8f" />
                <path d="M-7 0l5 5l9 -10" fill="none" stroke="#0b3a20" strokeWidth="4" />
              </g>
            </svg>
          </button>
        ))}
      </div>
      <div className={css.tally}>
        <p>
          <strong ref={digits}>{opening.crossings}</strong>
        </p>
        <span>{solved ? 'al dente' : 'crossings'}</span>
      </div>
      <p ref={speech} className="sr-only" aria-live="polite" />
    </div>
  );
}
