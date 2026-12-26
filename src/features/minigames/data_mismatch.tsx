'use client';
import { useRef, useState } from 'react';
import { Icon, tracePixels } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { type DataMismatchSolution, type DataMismatchSpec, type Kind, data_mismatch, dataMismatchRows, kindOf } from '@/game/puzzles/data_mismatch';
import { audio } from '@/lib/audio';
import { springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion } from '@/lib/motion';
import css from './data_mismatch.module.css';
import type { MinigameProps } from './types';

const NAMES: Record<Kind, string> = { number: 'number', text: 'text', date: 'date', yesNo: 'yes or no' };
/** One honest example per column says more than a rule. */
const LIKE: Record<Kind, string> = { number: '42', text: "'abc'", date: '2026-12-31', yesNo: 'true' };
const HUES: Record<Kind, string> = { number: '#ffc875', text: '#93e2a8', date: '#66dcd4', yesNo: '#b8a0ff' };
const blank = '............';
const hash = '...##..##...';
const bar = '.##########.';
const marks = '.####..####.';
const GLYPHS = {
  number: [blank, hash, hash, bar, bar, hash, hash, bar, bar, hash, hash, blank],
  text: [blank, blank, marks, marks, marks, '...##...##..', '..##...##...', '.##...##....', blank, blank, blank, blank],
  yesNo: [blank, blank, '..oooooooo..', '.oooooo####.', 'oooooo######', 'oooooo######', 'oooooo######', 'oooooo######', '.oooooo####.', '..oooooooo..', blank, blank],
} satisfies Partial<Record<Kind, readonly string[]>>;

const Glyph = ({ kind }: { kind: Kind }) =>
  kind === 'date' ? <Icon name="calendar" size={24} /> : (
    <svg width={24} height={24} viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden>
      <path d={tracePixels(GLYPHS[kind], '#')} />
      <path d={tracePixels(GLYPHS[kind], 'o')} opacity={0.5} />
    </svg>
  );

/** Upwards and faster than this (px per second), letting go is a throw. Slower, it is putting something down. */
const FLICK = 180;
/** The pull of a free cell, in px. */
const REACH = 80;
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Values lie around in a heap. Flick each one up into the column for its kind until they form a table. */
export function DataMismatchGame({ spec, equipment, onProgress, onSolve }: MinigameProps<DataMismatchSpec, DataMismatchSolution>) {
  const { columns, records } = spec;
  const rows = dataMismatchRows(spec);
  const answer = data_mismatch.solve(spec);
  /** Which record lies in each cell, column by column. */
  const [cells, setCells] = useState<(number | null)[]>(() => {
    const start = Array<number | null>(records.length).fill(null);
    const ready = Math.min(EFFECTS.assist[equipment.refactor_tool]!, records.length - 1);
    answer.slice(0, ready).forEach((c, i) => (start[start.indexOf(null, c * rows)] = i));
    return start;
  });
  const [ready] = useState(() => cells.filter((r) => r !== null).length);
  /** Cells that are taken or have a record on its way to them, so two throws never aim at the same one. */
  const claimed = useRef(cells);
  const stage = useRef<HTMLDivElement>(null);
  const pile = useRef<HTMLDivElement>(null);
  const cols = useRef<(HTMLElement | null)[]>([]);
  const chips = useRef<(HTMLElement | null)[]>([]);
  const aim = useRef(0);
  const magnet = EFFECTS.magnet[equipment.mouse]!;
  const solved = !cells.includes(null);

  const mark = (column: number | null) => cols.current.forEach((el, c) => el && (c === column ? (el.dataset.near = '') : delete el.dataset.near));
  /** The next free cell of a column, or its last one when it is full. */
  const cellOf = (c: number) => {
    const free = claimed.current.slice(c * rows, (c + 1) * rows).indexOf(null);
    return { at: c * rows + free, el: cols.current[c]!.querySelectorAll('[data-cell]')[free < 0 ? rows - 1 : free]! };
  };

  const send = (i: number, c: number, el: HTMLElement, home: { x: number; y: number }) => {
    const { at, el: cell } = cellOf(c);
    const goal = center(cell);
    const [dx, dy] = [goal.x - home.x, goal.y - home.y];
    const pan = clamp((c - (columns.length - 1) / 2) * 0.3, 0.6);
    el.dataset.flying = '';
    if (answer[i] === c) {
      claimed.current = claimed.current.with(at, i);
      const now = new DOMMatrix(getComputedStyle(el).transform);
      const ms = Math.max(120, Math.min(230, Math.hypot(dx - now.e, dy - now.f) * 0.75));
      void springTo(el, `translate(${dx}px,${dy}px) scale(0.78)`, { ms, easing: 'cubic-bezier(.25,.1,.5,1)' }).then(() => {
        if (!el.isConnected) return; // the bench was closed while it flew
        el.dataset.sorted = '';
        const spot = cell.getBoundingClientRect();
        audio.sfx('sort', { pan });
        // From both ends, so the value itself stays readable.
        for (const [x, angle] of [[spot.left + 8, Math.PI], [spot.right - 8, 0]] as const) {
          fx.burst(x, spot.top + spot.height / 2, { count: 7, colors: [HUES[columns[c]!], '#e8ebf5', '#52dc8f'], angle, spread: 1.1, speed: 170, size: 4 });
        }
        if (!prefersReducedMotion()) cols.current[c]!.animate([{ transform: 'none' }, { transform: 'translateY(3px)' }, { transform: 'none' }], { duration: 150, easing: 'ease-out' });
        setCells((all) => all.with(at, i));
        const left = chips.current.filter((chip) => chip && !('sorted' in chip.dataset)).length;
        onProgress(1 - left / records.length);
        if (left) return;
        stage.current!.style.setProperty('--sink', `${pile.current!.offsetHeight / 2}px`);
        onSolve(answer);
      });
      return;
    }
    // Knocks against the column, falls off and hops back to the heap.
    const calm = prefersReducedMotion();
    const from = getComputedStyle(el).transform;
    el.style.transform = '';
    setTimeout(() => {
      if (!el.isConnected) return;
      audio.sfx('reject', { pan });
      el.dataset.hint = '';
      nudge(cols.current[c], [{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 230 });
      const grow = (scale: number) => ({ color: '#ffb640', ...(calm ? {} : { transform: `scale(${scale})` }) });
      cols.current[c]!.querySelector('code')!.animate([grow(1.28), { ...grow(1.1), offset: 0.7 }, {}], { duration: 1100, easing: 'ease-out' });
    }, calm ? 0 : 120);
    void el.animate(
      [
        { transform: from === 'none' ? 'translate(0,0)' : from },
        { transform: `translate(${dx}px,${dy + 20}px) scale(.88)`, offset: 0.24, easing: 'cubic-bezier(.2,.5,.6,1)' },
        { transform: `translate(${dx * 0.7}px,${dy * 0.86 + 8}px) rotate(${dx > 0 ? -16 : 16}deg)`, offset: 0.4, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: `translate(${dx * 0.16}px,0) rotate(${dx > 0 ? -5 : 5}deg)`, offset: 0.68, easing: 'cubic-bezier(.2,.6,.6,1)' },
        { transform: `translate(${dx * 0.07}px,-20px) rotate(3deg)`, offset: 0.83, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { transform: 'none' },
      ],
      { duration: calm ? 1 : 520 },
    ).finished.then(() => {
      delete el.dataset.flying;
      audio.sfx('drop', { gain: 0.5 });
    }, () => {});
  };

  const grab = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    // One chip in two hands, or in a hand and called by a key, would take up two cells.
    if (solved || e.button > 0 || 'held' in el.dataset) return;
    for (const a of el.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel();
    el.style.transform = '';
    const home = center(el);
    const targets = columns.map((_, c) => ({ box: cols.current[c]!.getBoundingClientRect(), ...center(cellOf(c).el) }));
    const right = targets[answer[i]!]!;
    const top = Math.min(...targets.map((t) => t.box.top));
    const floor = Math.max(...targets.map((t) => t.box.bottom)) + 12;
    /** The column a chip lies on, or the one it would fly into if the hand let go right now. */
    const heading = (x: number, y: number, vx: number, vy: number): number | null => {
      const inside = y < floor;
      const thrown = vy < 0 && Math.hypot(vx, vy) > FLICK / magnet;
      if (!inside && !thrown) return null;
      /** Where its flight crosses a height, at most so many seconds from now. A chip that is put down stays where it is. */
      const flight = (level: number, seconds: number) => (thrown ? x + vx * Math.min(Math.max(0, y - level) / -vy, seconds) : x);
      const [from, to] = [flight(floor, 9), flight(top, inside ? 0.9 : 9)].sort((a, b) => a - b) as [number, number];
      const miss = ({ box }: (typeof targets)[number], inset: number) => Math.max(box.left + box.width * inset - to, from - box.right + box.width * inset, 0);
      // Nobody aims to the degree. A flight that just misses the right column counts, more so from far away and with a better mouse.
      if (miss(right, thrown ? 0.2 : 0) <= (12 + (inside ? 0 : (y - top) * 0.1)) * magnet) return answer[i]!;
      const at = flight((top + floor) / 2, inside ? 0.16 : 9);
      const best = targets.reduce((a, b) => (Math.abs(b.x - at) < Math.abs(a.x - at) ? b : a));
      return thrown || miss(best, 0) < 60 ? targets.indexOf(best) : null;
    };
    let still: ReturnType<typeof setTimeout> | undefined;
    el.dataset.held = '';
    delete el.dataset.hint;
    audio.sfx('grab');
    startDrag(e, {
      onMove({ dx, dy, vx, vy }) {
        const [x, y] = [home.x + dx, home.y + dy];
        const c = heading(x, y, vx, vy);
        mark(c);
        const t = c === null ? null : targets[c]!;
        const away = t ? Math.hypot(t.x - x, t.y - y) / (REACH * magnet) : 1;
        const pull = Math.max(0, 1 - away) * 0.65;
        el.style.transform = `translate(${dx + (t ? (t.x - x) * pull : 0)}px,${dy + (t ? (t.y - y) * pull : 0)}px)`;
        // It swings with the hand and hangs straight again when the hand rests.
        el.style.setProperty('--tilt', `${clamp(vx * 0.011, 13)}deg`);
        clearTimeout(still);
        still = setTimeout(() => el.style.setProperty('--tilt', '0deg'), 60);
      },
      onEnd({ dx, dy, vx, vy }, cancelled) {
        clearTimeout(still);
        el.style.setProperty('--tilt', '0deg');
        delete el.dataset.held;
        mark(null);
        const c = cancelled ? null : heading(home.x + dx, home.y + dy, vx, vy);
        if (c !== null) return send(i, c, el, home);
        audio.sfx('drop');
        void springTo(el, 'none', { ms: 200 });
        // A plain tap points at the places it could go.
        if (Math.hypot(dx, dy) < 6) for (const col of cols.current) col?.animate([{ transform: 'none' }, { transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    const number = Number(e.key) - 1;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault();
      aim.current = Math.max(0, Math.min(columns.length - 1, aim.current + step));
      return mark(aim.current);
    }
    const c = columns[number] ? number : ['Enter', ' ', 'ArrowUp'].includes(e.key) ? aim.current : null;
    if (c === null || e.repeat || solved || 'flying' in el.dataset || 'held' in el.dataset) return;
    e.preventDefault();
    mark(null);
    send(i, c, el, center(el));
    if (answer[i] === c) chips.current.find((chip) => chip && !('flying' in chip.dataset))?.focus();
  };

  return (
    <div ref={stage} className={css.stage} data-target="data_mismatch" data-solved={solved ? '' : undefined}>
      <div className={css.table} style={{ '--columns': columns.length } as React.CSSProperties}>
        {columns.map((kind, c) => (
          <div
            key={kind}
            ref={(el) => void (cols.current[c] = el)}
            className={css.column}
            data-column={kind}
            style={{ '--hue': HUES[kind], '--r': `${[-1.5, 1.2, -0.9, 1.7][c]}deg`, '--y': `${[3, -2, 4, 0][c]}px`, '--mid': (columns.length - 1) / 2 - c, '--order': c } as React.CSSProperties}
          >
            <div className={css.head}>
              <span className={css.glyph}><Glyph kind={kind} /></span>
              <strong>{NAMES[kind]}</strong>
              <code>{LIKE[kind]}</code>
            </div>
            <div className={css.cells}>
              {cells.slice(c * rows, (c + 1) * rows).map((record, r) => (
                <div key={r} className={css.cell} data-cell data-full={record === null ? undefined : ''}>
                  {record !== null && <span className={css.record} style={{ '--chars': records[record]!.length, '--line': r } as React.CSSProperties}>{records[record]}</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div ref={pile} className={css.pile} onBlur={() => mark(null)}>
        {records.map((value, i) => i >= ready && (
          <button
            key={i}
            ref={(el) => void (chips.current[i] = el)}
            type="button"
            className={`keycap ${css.chip}`}
            data-record={i}
            aria-label={`${value}. Press ${columns.map((kind, c) => `${c + 1} for ${NAMES[kind]}`).join(', ')}`}
            style={{ '--r': `${((i * 37) % 13) - 6}deg`, '--x': `${((i * 29) % 9) - 4}px`, '--y': `${((i * 53) % 11) - 5}px`, '--flip': i % 2 ? -1 : 1 } as React.CSSProperties}
            onPointerDown={(e) => grab(e, i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <span>
              {kindOf(value) === 'text' ? <><b className={css.quote}>&apos;</b>{value.slice(1, -1)}<b className={css.quote}>&apos;</b></> : value}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
