'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { type DependencySolution, type DependencySpec, dependency, joints } from '@/game/puzzles/dependency';
import { audio, ladder } from '@/lib/audio';
import { nearest, springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, unseen } from '@/lib/motion';
import css from './dependency.module.css';
import { Contents, Crumbs, Face, Slot, Tab, jointColors } from './dependency-parts';
import type { MinigameProps } from './types';

type Seats = readonly (number | null)[];
const REACH = 58;
/** A seated package gives way after this many px, so a click does not pull it out. */
const GRIP = 14;
const RUST = ['#ab4a38', '#742f34', '#e88148'];
const SIDES = { open: 'is free', holds: 'fits', wrong: 'does not fit' };

const put = (seats: Seats, i: number, h: number | null): Seats => seats.map((v, at) => (at === h ? i : v === i ? null : v));

/** Packages are missing from the chain. Fit loose ones into the holes until power reaches the app. */
export function DependencyGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<DependencySpec, DependencySolution>) {
  const { chain, tray, source, app } = spec;
  /** Where in the chain the holes are. */
  const holes = chain.flatMap((p, at) => (p ? [] : [at]));
  /** Which package sits in each hole. */
  const [seats, setSeats] = useState<Seats>(() => dependency.solve(spec).map((i, h) => (h < Math.min(EFFECTS.assist[equipment.refactor_tool]!, holes.length - 1) ? i : null)));
  const current = useRef(seats);
  const [heldAtFirst] = useState(() => joints(spec, seats).filter((j) => j === 'holds').length);
  const [hover, setHover] = useState<{ i: number; h: number } | null>(null);
  const [solved, setSolved] = useState(false);
  const bench = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLElement | null)[]>([]);
  const packs = useRef<(HTMLElement | null)[]>([]);
  const screen = useRef<HTMLDivElement>(null);
  const speech = useRef<HTMLParagraphElement>(null);
  const over = useRef(false);
  /** Keyboard play: the hole a package hovers over, and the one it came from. */
  const aim = useRef<{ h: number; from: number | null } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reach = REACH * EFFECTS.magnet[equipment.mouse]!;

  const later = (ms: number, run: () => void) => void timers.current.push(setTimeout(run, ms));
  const burst = (el: Element, options: Parameters<typeof fx.burst>[2]) => {
    const r = el.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, options);
  };
  const clips = (k: number) => [...bench.current!.querySelectorAll<HTMLElement>(`[data-joint="${k}"]`)];
  /** How far a package has to travel from its place in the tray. */
  const offset = (i: number, h: number | null) => {
    if (h === null) return { x: 0, y: 0 };
    const a = packs.current[i]!.parentElement!.getBoundingClientRect();
    const b = cells.current[h]!.getBoundingClientRect();
    return { x: b.left - a.left, y: b.top - a.top };
  };
  const send = (i: number, h: number | null, raise = 0) => {
    const { x, y } = offset(i, h);
    void springTo(packs.current[i]!, `translate(${x}px,${y - raise}px)`, { ms: h === null ? 220 : 180 });
  };
  /** The joint that rules a package out of a hole, whatever else ends up next to it. -1 if there is none. */
  const clash = (i: number, h: number) => joints(spec, holes.map((_, at) => (at === h ? i : null))).indexOf('wrong');

  useLayoutEffect(() => {
    over.current = false;
    // Packages in the chain are only moved there on screen, so they have to follow when the layout changes.
    const watch = new ResizeObserver(() =>
      current.current.forEach((i, h) => {
        if (i === null) return;
        const { x, y } = offset(i, h);
        packs.current[i]!.style.transform = `translate(${x}px,${y}px)`;
      }),
    );
    watch.observe(bench.current!);
    // The current looks for a way across.
    const spark = setInterval(() => {
      const tip = bench.current!.querySelector('[data-tip]')?.getBoundingClientRect();
      if (tip && !unseen(bench.current)) fx.burst(tip.right, tip.top + 2, { count: 4, colors: ['#c9e6ff', '#58b0ff'], speed: 110, size: 4, angle: -Math.PI / 2, spread: 0.9, life: 0.4 });
    }, 1700);
    const pending = timers.current;
    return () => {
      over.current = true;
      watch.disconnect();
      clearInterval(spark);
      pending.forEach(clearTimeout);
    };
  }, []);

  const commit = (next: Seats) => {
    const before = joints(spec, current.current);
    const after = joints(spec, next);
    current.current = next;
    setSeats(next);
    const held = after.filter((j) => j === 'holds').length;
    onProgress(Math.max(0, held - heldAtFirst) / (after.length - heldAtFirst));
    const fresh = after.flatMap((j, k) => (j === 'holds' && before[k] !== 'holds' ? [k] : []));
    // Click, click: one joint after the other.
    fresh.forEach((k, n) =>
      later(70 + n * 90, () => {
        audio.sfx('connect', { pitch: ladder(held - fresh.length + n - heldAtFirst) });
        const gives = k ? (chain[k - 1] ?? tray[next[holes.indexOf(k - 1)]!])!.gives : source;
        for (const clip of clips(k)) burst(clip, { count: 13, colors: jointColors(gives), speed: 200, size: 5 });
      }),
    );
    if (after.some((j, k) => j === 'wrong' && before[k] !== 'wrong')) later(90, () => audio.sfx('reject', { gain: 0.7 }));
    if (held < after.length) return;
    over.current = true;
    setSolved(true);
    onSolve(next as number[]);
    later(600, () => {
      burst(screen.current!, { count: 26, speed: 260, size: 6 });
      audio.sfx('test_pass', { pitch: 12, gain: 0.5 });
    });
  };
  const putBack = (i: number) => {
    audio.sfx('drop');
    send(i, null);
  };
  /** Lets go of package `i` over hole `h`. `from` is the hole it was in before. */
  const land = (i: number, h: number, from: number | null) => {
    const seated = current.current;
    const bad = clash(i, h);
    if (bad >= 0) {
      audio.sfx('reject');
      for (const clip of clips(bad)) nudge(clip, [{ translate: '0' }, { translate: '-5px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], { duration: 240 });
      const back = from !== null && seated[from] === null ? from : null;
      send(i, back);
      return back === null ? undefined : commit(put(seated, i, back));
    }
    const other = seated[h] ?? null;
    let next = put(seated, i, h);
    if (other === null) burst(cells.current[h]!, { count: 9, colors: RUST, speed: 150, size: 5 });
    else {
      // Whoever sat here trades places if it can.
      const trade = from !== null && next[from] === null && clash(other, from) < 0 ? from : null;
      if (trade !== null) next = put(next, other, trade);
      send(other, trade);
    }
    audio.sfx(other === null ? 'snap' : 'swap');
    send(i, h);
    commit(next);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    if (e.button > 0 || over.current || el.dataset.held !== undefined) return;
    const seat = current.current.indexOf(i);
    const from = seat < 0 ? null : seat;
    const start = new DOMMatrix(getComputedStyle(el).transform);
    for (const a of el.getAnimations()) a.cancel();
    el.style.transform = `translate(${start.e}px,${start.f}px)`;
    const targets = holes.map((_, h) => ({ ...offset(i, h), h, clash: clash(i, h) >= 0 }));
    let near: (typeof targets)[number] | null = null;
    let loose = from === null;
    let calm: ReturnType<typeof setTimeout>;
    const box = el.firstElementChild as HTMLElement;
    const mark = (next: typeof near) => {
      if (next === near) return;
      near = next;
      setHover(next && { i, h: next.h });
      if (next) audio.sfx('rotate_tick', { gain: 0.35, pitch: next.h * 2 });
    };
    // The arrow keys may have left another one floating over its hole.
    if (aim.current && hover && hover.i !== i) send(hover.i, null);
    aim.current = null;
    el.dataset.held = '';
    audio.sfx('grab');
    startDrag(e, {
      onMove({ dx, dy, vx }) {
        if (!loose && Math.hypot(dx, dy) > GRIP) {
          loose = true;
          audio.sfx('grab', { pitch: 5 });
          if (!over.current) commit(put(current.current, i, null));
        }
        const x = start.e + dx * (loose ? 1 : 0.35);
        const y = start.f + dy * (loose ? 1 : 0.35);
        mark(loose && !over.current ? nearest(x, y, targets, reach) : null);
        // A hole pulls harder the closer the package gets. One it cannot fit into keeps it floating above.
        const close = near ? 1 - Math.hypot(near.x - x, near.y - y) / reach : 0;
        const pull = near && !near.clash ? close ** 0.7 * 0.85 : 0;
        const lift = near?.clash ? close * 20 : 0;
        el.style.transform = `translate(${x + (near ? near.x - x : 0) * pull}px,${y + (near ? near.y - y : 0) * pull - lift}px)`;
        box.style.rotate = `${Math.max(-7, Math.min(7, vx / 130)) * (1 - pull)}deg`;
        clearTimeout(calm);
        calm = setTimeout(() => (box.style.rotate = '0deg'), 60);
      },
      onEnd({ dx, dy, tap }, cancelled) {
        clearTimeout(calm);
        delete el.dataset.held;
        box.style.rotate = '';
        setHover(null);
        if (!loose) return send(i, from);
        // With strong magnets even the tray is within reach of a hole.
        const hit = cancelled || over.current || tap ? null : nearest(start.e + dx, start.f + dy, targets, reach);
        if (hit) land(i, hit.h, from);
        else putBack(i);
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] ?? 0;
    const act = e.key === 'Enter' || e.key === ' ';
    const a = aim.current;
    if (over.current || (!step && !act && !(e.key === 'Escape' && a))) return;
    e.preventDefault();
    e.stopPropagation();
    if (a && !step) {
      aim.current = null;
      setHover(null);
      return act ? land(i, a.h, a.from) : putBack(i);
    }
    const seat = current.current.indexOf(i);
    const from = a ? a.from : seat < 0 ? null : seat;
    const h = a ? (a.h + step + holes.length) % holes.length : (from ?? Math.max(0, current.current.indexOf(null)));
    if (seat >= 0) commit(put(current.current, i, null));
    aim.current = { h, from };
    setHover({ i, h });
    send(i, h, 18);
    audio.sfx('rotate_tick');
    const would = joints(spec, put(current.current, i, h));
    speech.current!.textContent = `Hole ${h + 1} of ${holes.length}. Left side ${SIDES[would[holes[h]!]!]}, right side ${SIDES[would[holes[h]! + 1]!]}. Enter to let go.`;
  };
  const onBlur = (i: number) => {
    if (!aim.current) return;
    aim.current = null;
    setHover(null);
    send(i, null);
  };

  const held = joints(spec, seats);
  const hint = hover && joints(spec, put(seats, hover.i, hover.h));
  const row = chain.map((p, at) => p ?? tray[seats[holes.indexOf(at)] ?? -1]);
  const stop = held.findIndex((j) => j !== 'holds');
  /** How many joints in a row carry power, counted from the supply. */
  const power = stop < 0 ? held.length : stop;

  const cols = compact ? 3 : chain.length === 6 ? 4 : 5;
  const starts = Array.from({ length: Math.floor(chain.length / cols) + 1 }, (_, r) => r * cols);
  const wide = compact ? 3 : 4;
  const per = tray.length > wide ? Math.ceil(tray.length / 2) : tray.length;
  return (
    <div ref={bench} className={css.bench} data-compact={compact || undefined} data-solved={solved || undefined} style={{ '--cols': cols, '--per': per } as React.CSSProperties}>
      <div className={css.chain}>
        {starts.map((s, r) => {
          const end = Math.min(chain.length, s + cols);
          const last = r === starts.length - 1;
          const before = s ? row[s - 1]?.gives : source;
          const lit = Math.max(0, Math.min(end, power) - s);
          const all = last ? power === held.length : power >= end && s + lit === end;
          return (
            <div key={s} className={css.rail} data-live={(s > 0 && power >= s) || undefined}>
              <div className={css.wire}>
                <b data-tip={(!all && power >= s && power <= end) || undefined} style={{ transform: `translateX(${all ? '0' : power >= s ? `calc(8px + ${lit} * var(--w) - 100%)` : 'calc(-100% - 3px)'})` }}>
                  <i />
                </b>
              </div>
              <div className={`${css.sleeve} ${s ? css.in : css.supply}`} style={{ zIndex: 21 - s }}>
                {!s && <Icon name="bolt" size={16} />}
                {before && <Tab joint={before} joined={held[s] === 'holds'} />}
              </div>
              {chain.slice(s, end).map((p, n) => {
                const at = s + n;
                const h = holes.indexOf(at);
                return p ? (
                  <div key={at} className={css.pack} data-on={power > at || undefined} style={{ zIndex: 20 - at, '--at': at } as React.CSSProperties}>
                    <Contents pack={p} left={held[at] === 'holds'} right={held[at + 1] === 'holds'} />
                  </div>
                ) : (
                  <div key={at} ref={(el) => void (cells.current[h] = el)} className={css.hole} data-hole={h} data-near={hover?.h === h ? (hint![at] === 'wrong' || hint![at + 1] === 'wrong' ? 'no' : 'yes') : undefined}>
                    <Crumbs />
                  </div>
                );
              })}
              {last ? (
                <div className={css.app} style={{ zIndex: 20 - end, '--span': cols - (end - s) } as React.CSSProperties} aria-label={solved ? 'The app is running' : 'The app has no power'} role="img">
                  <Slot joint={app} joined={held[end] === 'holds'} />
                  <div ref={screen} className={css.screen}>
                    <Face on={solved} />
                    <span>{solved ? 'it works' : 'no power'}</span>
                  </div>
                </div>
              ) : (
                <div className={`${css.sleeve} ${css.out}`} style={{ zIndex: 20 - end }}>{row[end] && <Slot joint={row[end].takes} joined={held[end] === 'holds'} />}</div>
              )}
              {held.slice(s, end + 1).map((j, n) => (
                <i key={n} className={css.clip} data-joint={s + n} data-hold={j} data-hint={hint && hint[s + n] !== j ? hint[s + n] : undefined} style={{ '--n': n } as React.CSSProperties} />
              ))}
            </div>
          );
        })}
      </div>
      <div className={css.tray}>
        {tray.map((p, i) => {
          const h = seats.indexOf(i);
          const at = holes[h];
          const bad = at === undefined ? 0 : held[at + 1] === 'wrong' ? -1 : held[at] === 'wrong' ? 1 : 0;
          return (
            <div key={p.name} className={css.place}>
              <button
                ref={(el) => void (packs.current[i] = el)}
                type="button"
                className={css.loose}
                data-pack={i}
                data-in={at === undefined ? undefined : h}
                aria-label={`${p.name}, takes ${p.takes}, gives ${p.gives}${at === undefined ? '' : `, in hole ${h + 1}`}`}
                style={{ zIndex: at === undefined ? undefined : 20 - at, '--at': at ?? 0, '--tilt': `${at === undefined ? [-1.6, 1.1, -0.7, 1.7, -1.2, 0.8][i % 6] : bad * 2}deg` } as React.CSSProperties}
                onPointerDown={(e) => onPointerDown(e, i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                onBlur={() => onBlur(i)}
              >
                <span className={css.pack}>
                  <Contents pack={p} left={at !== undefined && held[at] === 'holds'} right={at !== undefined && held[at + 1] === 'holds'} />
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <p ref={speech} className="sr-only" aria-live="polite" />
    </div>
  );
}
