'use client';
import { Fragment, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import syntax from '@/features/debugging/editor.module.css';
import { EFFECTS } from '@/game/config/equipment';
import { away, condition, infinite_loop, inOrder, turn, type InfiniteLoopSolution, type InfiniteLoopSpec, type LoopRing } from '@/game/puzzles/infinite_loop';
import { audio, type LoopHandle } from '@/lib/audio';
import { startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { meantForOthers } from '@/lib/keys';
import { prefersReducedMotion } from '@/lib/motion';
import { animateDial, dialSize, MARGIN, SLOT, type DialState } from './infinite_loop-dial';
import { Clamp, ringPath, rust, Side, spoke, Top } from './infinite_loop-shapes';
import css from './infinite_loop.module.css';
import type { MinigameProps } from './types';

const CAPS = ['#f3eddd', '#eae3d2', '#ddd5c1', '#cfc6b0'];
const NAMES: Record<LoopRing['part'], string> = { start: 'the start value', test: 'the comparison', limit: 'the limit', step: 'the step' };
/** Half the space between two rings. */
const GROOVE = 2;
/** Below this width the exit points into the free corner, so the dial can have the whole width. */
const STACK_BELOW = 480;

/** A process circles inside rings that each have one gap. Turn them until all gaps face the exit. */
export function InfiniteLoopGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<InfiniteLoopSpec, InfiniteLoopSolution>) {
  const { rings, links, notches } = spec;
  const count = rings.length;
  const { hub, pitch, casing, radius } = dialSize(count);
  /** The notch every ring is at. */
  const [at, setAt] = useState(() => {
    const ready = inOrder(spec).slice(0, Math.min(EFFECTS.assist[equipment.refactor_tool]!, count - 1));
    const home = infinite_loop.solve(spec);
    return rings.map((ring, i) => (ready.includes(i) ? home[i]! : ring.at));
  });
  const [held, setHeld] = useState<number | null>(null);
  /** The ring the arrow keys turn. */
  const [picked, setPicked] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [stacked, setStacked] = useState(compact);
  const state = useRef<DialState & { solved: boolean }>({ at, lean: rings.map(() => 0), held: rings.map(() => false), solved: false });
  const dial = useRef<ReturnType<typeof animateDial>>(null);
  const hum = useRef<LoopHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const goal = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const laps = useRef<HTMLElement>(null);
  const sides = useRef<(SVGGElement | null)[]>([]);
  const tops = useRef<(SVGGElement | null)[]>([]);
  const clamps = useRef<(SVGGElement | null)[]>([]);
  const says = condition(spec, at);
  const isOpen = (i: number) => away(spec, i, at[i]!) === 0;
  const open = rings.filter((_, i) => isOpen(i)).length;
  const focus = held ?? picked;
  /** The ring in the hand, and whatever it drags along. */
  const moves = held === null ? [] : turn(spec, rings.map(() => 0), held, 1);

  useLayoutEffect(() => {
    const motion = animateDial(
      spec,
      {
        root: root.current!, svg: svg.current!, goal: goal.current!, canvas: canvas.current!, laps: laps.current!,
        rings: rings.map((_, i) => [sides.current[i]!, tops.current[i]!] as const),
        links: links.map((_, k) => clamps.current[k]!),
      },
      state.current,
      {
        onBounce: (x, y, angle) => fx.burst(x, y, { count: 4, colors: ['#66dcd4', '#c8fffa'], angle, spread: 0.9, speed: 130, size: 3, life: 0.3 }),
        onArrive(x, y, angle) {
          setArrived(true);
          audio.sfx('snap');
          fx.burst(x, y, { count: 26, angle: angle + Math.PI, spread: 1.2, speed: 330, size: 5 });
          const push = `translate(${Math.cos(angle) * 9}px,${Math.sin(angle) * 9}px)`;
          if (!prefersReducedMotion()) goal.current?.animate([{ transform: 'none' }, { transform: push, offset: 0.2 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' });
        },
      },
    );
    dial.current = motion;
    // A program that never stops running. The silence afterwards is half the relief.
    const running = (hum.current = audio.loop('run'));
    running.set(0.2);
    const observer = new ResizeObserver(() => {
      const narrow = root.current!.clientWidth < STACK_BELOW;
      setStacked(narrow);
      // The new layout has to be on screen before it can be measured.
      requestAnimationFrame(() => root.current && motion.measure(narrow ? -Math.PI / 4 : 0));
    });
    observer.observe(root.current!);
    return () => {
      observer.disconnect();
      motion.stop();
      running.stop();
    };
  }, [spec, rings, links]);

  /** One notch at a time, so a fast spin cannot skip past the way out. Says whether that was the last one. */
  const step = (i: number, by: 1 | -1): boolean => {
    const s = state.current;
    s.at = turn(spec, s.at, i, by);
    setAt(s.at);
    dial.current?.wake();
    const free = s.at.filter((notch, k) => away(spec, k, notch) === 0).length;
    // The right notch sounds different, as it should on a safe.
    audio.sfx('rotate_tick', { pitch: (away(spec, i, s.at[i]!) ? 0 : 7) - i * 2 });
    onProgress(free / count);
    if (free < count) return false;
    s.solved = true;
    s.lean.fill(0);
    s.held.fill(false);
    setSolved(true);
    setHeld(null);
    setPicked(null);
    hum.current?.stop();
    dial.current?.escape();
    onSolve(s.at.map((notch) => ((notch % notches) + notches) % notches));
    return true;
  };

  const reach = 0.5 * EFFECTS.magnet[equipment.mouse]!;
  /** Follows the hand: `x` is where the ring would be if it had no notches. */
  const follow = (i: number, x: number) => {
    const s = state.current;
    const past = away(spec, i, x);
    const off = past > notches / 2 ? past - notches : past;
    const rest = Math.round(Math.abs(off) < reach ? x - off : x);
    while (s.at[i] !== rest) if (step(i, rest > s.at[i]! ? 1 : -1)) return;
    // Between notches it gives a little and then jumps: that is the weight in the hand.
    const lean = Math.max(-0.3, Math.min(0.3, (x - rest) * 0.45));
    s.lean = turn(spec, rings.map(() => 0), i, lean);
    dial.current?.wake();
  };

  const onPointerDown = (e: React.PointerEvent<SVGGElement>, i: number) => {
    const s = state.current;
    if (s.solved || e.button > 0) return;
    const box = svg.current!.getBoundingClientRect();
    const [cx, cy] = [box.left + box.width / 2, box.top + box.height / 2];
    let x = s.at[i]!;
    let last = Math.atan2(e.clientY - cy, e.clientX - cx);
    s.held = turn(spec, rings.map(() => 0), i, 1).map(Boolean);
    setHeld(i);
    setPicked(null);
    audio.sfx('grab');
    dial.current?.wake();
    startDrag(e, {
      onMove(p) {
        if (s.solved) return;
        const now = Math.atan2(p.y - cy, p.x - cx);
        const turned = now - last - Math.PI * 2 * Math.round((now - last) / (Math.PI * 2));
        last = now;
        // Right on the centre a hair's breadth is half a turn.
        if (Math.hypot(p.x - cx, p.y - cy) > 14) follow(i, (x += (turned * notches) / (Math.PI * 2)));
      },
      onEnd({ tap }, cancelled) {
        if (s.solved) return;
        s.lean = rings.map(() => 0);
        s.held = rings.map(() => false);
        setHeld(null);
        // A plain tap is a small turn.
        if (tap && !cancelled) step(i, 1);
        dial.current?.wake();
      },
    });
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || state.current.solved || meantForOthers(e, root.current)) return;
    const way = { ArrowRight: 1 as const, ArrowLeft: -1 as const }[e.key];
    const hop = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!way && !hop) return;
    e.preventDefault();
    const now = picked ?? rings.findLastIndex((_, i) => !isOpen(i));
    const next = Math.max(0, Math.min(count - 1, now + (picked === null ? 0 : (hop ?? 0))));
    setPicked(next);
    if (way) step(next, way);
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** The way out is not open yet: show what is still in front of it. */
  const refuse = () => {
    if (state.current.solved) return;
    audio.sfx('reject');
    rings.forEach((_, i) => {
      if (isOpen(i)) return;
      tops.current[i]?.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 260, delay: i * 60 });
    });
  };

  const exit = stacked ? -45 : 0;
  const mark = (part: LoopRing['part'], text: string, kind?: string) => {
    const i = rings.findIndex((r) => r.part === part);
    if (i < 0) return <span className={kind}>{text}</span>;
    return (
      <span key={says[part]} className={css.token} data-ok={isOpen(i) || undefined} data-focus={focus === i || undefined}>
        {text}
      </span>
    );
  };

  return (
    <div ref={root} className={css.root} data-stacked={stacked || undefined} data-solved={solved || undefined} data-arrived={arrived || undefined}>
      <svg
        ref={svg}
        className={css.dial}
        viewBox={`${-radius - MARGIN} ${-radius - MARGIN} ${2 * (radius + MARGIN)} ${2 * (radius + MARGIN)}`}
        style={{ width: 2 * (radius + MARGIN), '--exit': `${exit}deg` } as React.CSSProperties}
        role="group"
        aria-label="The loop"
        data-target="loop-dial"
      >
        <circle r={casing + 2} className={css.floor} />
        <rect x={0} y={-SLOT} width={radius + 8} height={SLOT * 2} className={css.path} />
        <circle r={hub} className={css.pit} />
        <g className={css.casing}>
          {stacked && <path d={`M${radius - 4} ${-SLOT - 7}h22M${radius - 4} ${SLOT + 7}h22`} className={css.spout} />}
          <Side d={ringPath(casing, radius, SLOT + 3)} />
          <Top d={ringPath(casing, radius, SLOT + 3)} />
          <path d={Array.from({ length: 11 }, (_, k) => spoke(((k + 1) * Math.PI) / 6, radius - 6.5, radius - 6)).join('')} className={css.rivets} style={{ '--z': '1.5px' } as React.CSSProperties} />
          <path d={`M${radius - 14} -8l12 8l-12 8z`} className={css.arrow} />
        </g>
        {rings.map((ring, i) => (
          <g key={i} ref={(el) => void (sides.current[i] = el)} className={css.ring} data-open={isOpen(i) || undefined} style={{ '--i': i } as React.CSSProperties}>
            <Side d={ringPath(hub + i * pitch + GROOVE, hub + (i + 1) * pitch - GROOVE, SLOT)} />
          </g>
        ))}
        {rings.map((ring, i) => {
          const [inner, outer] = [hub + i * pitch + GROOVE, hub + (i + 1) * pitch - GROOVE];
          const middle = (inner + outer) / 2;
          // The hub belongs to the first ring and the rim to the last: more room for a thumb.
          const [lo, hi] = [i ? inner - GROOVE : 0, i === count - 1 ? radius + 14 : outer + GROOVE];
          const past = away(spec, i, at[i]!);
          return (
            <g
              key={i}
              ref={(el) => void (tops.current[i] = el)}
              className={css.ring}
              data-ring={i}
              data-reach={middle / (2 * (radius + MARGIN))}
              data-away={past}
              data-open={past === 0 || undefined}
              data-held={moves[i] ? '' : undefined}
              data-picked={picked === i || undefined}
              style={{ '--i': i, '--cap': CAPS[i] } as React.CSSProperties}
              role="slider"
              tabIndex={solved ? -1 : 0}
              aria-label={`Ring ${i + 1} of ${count}, ${NAMES[ring.part]}`}
              aria-valuemin={0}
              aria-valuemax={notches - 1}
              aria-valuenow={past}
              aria-valuetext={past ? `${Math.min(past, notches - past)} from the exit, says ${says[ring.part]}` : `open, says ${says[ring.part]}`}
              onPointerDown={(e) => onPointerDown(e, i)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPicked(i)}
            >
              <circle r={(lo + hi) / 2} strokeWidth={hi - lo} className={css.hit} />
              <Top d={ringPath(inner, outer, SLOT)} />
              <path d={Array.from({ length: notches - 1 }, (_, k) => spoke(((k + 1) * Math.PI * 2) / notches, outer - 11, outer - 5)).join('')} className={css.ticks} style={{ '--z': '1.5px' } as React.CSSProperties} />
              <path d={ringPath(middle - 5, middle + 5, SLOT + 4)} className={css.inlay} style={{ '--z': '1.5px' } as React.CSSProperties} />
              <path d={rust(ring.gap * 97 + i, inner, outer)} className={css.rust} style={{ '--z': '1.5px' } as React.CSSProperties} />
            </g>
          );
        })}
        {links.map(({ from, to, dir }, k) => (
          <g key={k} ref={(el) => void (clamps.current[k] = el)} className={css.link} data-dir={dir}>
            {[5, 3, 0].map((z) => (
              <g key={z} className={z ? css.under : css.over} style={{ '--z': `${z - 2}px` } as React.CSSProperties}>
                <Clamp from={hub + (from + 0.5) * pitch} to={hub + (to + 0.5) * pitch} angle={((Math.floor(notches / 2) + 0.5 + k * 2) * 360) / notches} back={dir < 0} />
              </g>
            ))}
          </g>
        ))}
      </svg>

      <code className={css.code} aria-live="polite">
        {[
          <Fragment key="a"><span className={syntax.keyword}>for</span>&nbsp;(<span className={syntax.keyword}>let</span>&nbsp;i = {mark('start', says.start, syntax.number)};</Fragment>,
          <Fragment key="b">i {mark('test', says.test, syntax.punct)} {mark('limit', says.limit)};</Fragment>,
          <Fragment key="c">{mark('step', says.step)})</Fragment>,
        ].map((clause, k) => <span key={k}>{clause}</span>)}
      </code>
      <div className={css.way}>
        <span className={css.lane}>{rings.map((_, i) => <i key={i} data-lit={i < open || undefined} />)}</span>
        <button ref={goal} type="button" className={`keycap ${arrived ? 'keycap-fix' : 'keycap-dark'} ${css.goal}`} aria-label={solved ? 'Returned' : 'Return. Blocked until every gap faces the exit'} onClick={refuse}>
          {arrived && <Icon name="check" size={16} />}return
        </button>
      </div>
      <p className={css.laps} aria-hidden="true">
        <b ref={laps as React.RefObject<HTMLElement>}>0</b>
        <span>{arrived ? 'laps, and done' : 'laps and counting'}</span>
      </p>
      <canvas ref={canvas} className={css.air} />
    </div>
  );
}
