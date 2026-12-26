'use client';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { helped, lacking, type PerformanceSolution, type PerformanceSpec, SEATS, throughput } from '@/game/puzzles/performance';
import { audio, type LoopHandle } from '@/lib/audio';
import { springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge } from '@/lib/motion';
import { type Line, lineSize, runFlow } from './performance-flow';
import type { MinigameProps } from './types';
import css from './performance.module.css';

/** Where workers without a job wait. */
const BENCH = -1;
/** How far beside the line a worker may be dropped and still get there, in px. */
const REACH = 30;
/** How full the gauge is when the target is met. */
const MARK = 0.68;
const GEAR = Array.from({ length: 8 }, (_, k) =>
  ([[7.4, -0.27], [10.6, -0.18], [10.6, 0.18], [7.4, 0.27]] as const).map(([r, off]) => {
    const a = (k * Math.PI) / 4 + off;
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }).join('L')).join('L');
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
const centre = (el: Element) => {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
};
const shake = (el: Element | null) => nudge(el, [0, -5, 4, -2, 0].map((x) => ({ translate: `${x}px` })), { duration: 220 });

/** A worker. It turns while there is something to do, and stands still if nobody needs it. */
const Gear = ({ back = false, idle = false }: { back?: boolean; idle?: boolean }) => (
  <span className={css.gear} data-back={back || undefined} data-idle={idle || undefined}>
    {[css.side, css.face].map((name) => (
      <svg key={name} viewBox="-11 -11 22 22" className={name} aria-hidden>
        <path d={`M${GEAR}z`} />
        <circle r="3.4" />
      </svg>
    ))}
  </span>
);

/** Packets pile up on top of whoever is too slow. Move workers until the whole line keeps up. */
export function PerformanceGame({ spec, equipment, onProgress, onSolve }: MinigameProps<PerformanceSpec, PerformanceSolution>) {
  const { stages, target } = spec;
  const [start] = useState(() => helped(spec, equipment));
  const [crew, setCrew] = useState(start);
  /** Where the worker that is on the move came from. */
  const [hand, setHand] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [width, setWidth] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const bench = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const carried = useRef<HTMLDivElement>(null);
  const bodies = useRef<(HTMLDivElement | null)[]>([]);
  const flow = useRef<ReturnType<typeof runFlow>>(null);
  const hum = useRef<LoopHandle>(null);
  const g = lineSize(width || 700, stages.length);
  const pool = sum(spec.crew);
  const spare = pool - sum(crew) - (hand === null ? 0 : 1);
  const pace = throughput(spec, crew);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => setWidth(root.current!.clientWidth - 16));
    observer.observe(root.current!);
    const running = (hum.current = audio.loop('run'));
    return () => {
      observer.disconnect();
      running.stop();
    };
  }, []);
  useLayoutEffect(() => {
    if (!width) return;
    const running = runFlow(canvas.current!, spec, lineSize(width, stages.length));
    flow.current = running;
    return running.stop;
  }, [spec, stages.length, width]);
  useLayoutEffect(() => {
    if (!width) return;
    flow.current?.crew(crew);
    // A line at full speed purrs. A jammed one labours.
    if (!solved) hum.current?.set(0.12 + 0.3 * Math.min(1, pace / target));
  }, [crew, width, pace, target, solved]);

  const node = (to: number) => (to === BENCH ? bench.current! : bodies.current[to]!);
  /** The peg where the next worker of a stage goes. */
  const peg = (to: number, workers: readonly number[]) => (to === BENCH ? bench.current! : (bodies.current[to]!.querySelectorAll('[data-peg]')[workers[to]!] ?? bodies.current[to]!));
  const at = ({ x, y }: { x: number; y: number }) => {
    const box = root.current!.getBoundingClientRect();
    return `translate(${(x - box.left).toFixed(1)}px,${(y - box.top).toFixed(1)}px)`;
  };
  /** A worker who has left `rest` behind arrives somewhere. */
  const arrive = async (rest: number[], to: number, ms: number) => {
    await springTo(carried.current!, at(centre(peg(to, rest))), { ms });
    // Closed in the meantime.
    if (!root.current) return;
    setHand(null);
    const next = to === BENCH ? rest : rest.with(to, rest[to]! + 1);
    setCrew(next);
    if (to === BENCH) audio.sfx('drop');
    else {
      const { x, y } = centre(peg(to, rest));
      audio.sfx('snap', { pitch: next[to]! * 2 - 5 });
      fx.burst(x, y, { count: 12, colors: ['#ffd35e', '#fff0bd', '#c9921f'], speed: 190 });
    }
    const all = lacking(spec, start);
    onProgress(Math.max(0, all - lacking(spec, next)) / all);
    if (throughput(spec, next) < target) return;
    setSolved(true);
    hum.current?.stop();
    flow.current?.relief();
    for (const i of stages.keys()) {
      setTimeout(() => {
        const b = bodies.current[i]?.getBoundingClientRect();
        if (!b) return;
        audio.sfx('slide', { pitch: i * 3, gain: 0.7 });
        fx.burst(b.right, b.top, { count: 14, colors: ['#58b0ff', '#c4e2ff', '#52dc8f'], angle: -Math.PI / 2, spread: 0.5, speed: 380 });
      }, i * 80);
    }
    // Whoever is still on the bench lends a hand at the front.
    onSolve(next.with(0, next[0]! + pool - sum(next)));
  };
  /** The last order given while somebody was still on the way. Only one: a queue would run on after a held key. */
  const waiting = useRef<readonly [number, number] | null>(null);
  /** Sends a worker somewhere without dragging. */
  const send = (from: number, to: number) => {
    if (solved) return;
    if (hand !== null) return void (waiting.current = [from, to]);
    const none = from === BENCH ? spare < 1 : !crew[from];
    if (none || (to !== BENCH && crew[to]! >= SEATS)) {
      audio.sfx('reject');
      return shake(node(none ? from : to));
    }
    const rest = from === BENCH ? crew : crew.with(from, crew[from]! - 1);
    for (const a of carried.current!.getAnimations()) a.cancel();
    carried.current!.style.transform = at(centre(peg(from, rest)));
    setHand(from);
    setCrew(rest);
    void arrive(rest, to, 170);
  };

  const catchUp = useEffectEvent(() => {
    const order = waiting.current;
    waiting.current = null;
    if (order) send(...order);
  });
  useLayoutEffect(() => {
    if (hand === null) catchUp();
  }, [hand]);

  const grab = (e: React.PointerEvent<HTMLElement>, from: number) => {
    if (solved || hand !== null || e.button > 0 || (from === BENCH ? spare : crew[from]!) < 1) return;
    const el = carried.current!;
    const rest = from === BENCH ? crew : crew.with(from, crew[from]! - 1);
    const reach = REACH * EFFECTS.magnet[equipment.mouse]!;
    const open = (to: number) => to === BENCH || rest[to]! < SEATS;
    let near: number | null = null;
    const mark = (to: number | null) => {
      if (to === near) return;
      if (near !== null) delete node(near).dataset.near;
      if (to !== null) node(to).dataset.near = open(to) ? 'free' : 'full';
      near = to;
    };
    for (const a of el.getAnimations()) a.cancel();
    el.style.transform = at({ x: e.clientX, y: e.clientY });
    setHand(from);
    setCrew(rest);
    audio.sfx('grab');
    startDrag(e, {
      onMove({ x, y }) {
        // Measured every time: the page can scroll underneath.
        const floor = line.current!.getBoundingClientRect();
        const spots = stages.map((_, i) => centre(bodies.current[i]!));
        // Anywhere below the line is the bench. On the line it is whichever machine is closest.
        const beside = y < floor.top - reach || x < floor.left - reach || x > floor.right + reach;
        const far = spots.map((s) => Math.abs(s.x - x));
        mark(y > floor.bottom + 16 ? BENCH : beside ? null : far.indexOf(Math.min(...far)));
        // The free peg pulls.
        const pull = near !== null && near !== BENCH && open(near) ? centre(peg(near, rest)) : { x, y };
        el.style.transform = at({ x: x + (pull.x - x) * 0.4, y: y + (pull.y - y) * 0.4 });
      },
      onEnd({ dx, dy }, cancelled) {
        const to = near;
        mark(null);
        // A tap sends a worker to the bench. One on the bench asks where to go.
        if (!cancelled && Math.hypot(dx, dy) < 6) {
          if (from === BENCH) root.current!.querySelectorAll('[data-add]').forEach(shake);
          return void arrive(rest, BENCH, from === BENCH ? 1 : 170);
        }
        if (!cancelled && to !== null && open(to)) return void arrive(rest, to, 90);
        audio.sfx(to === null ? 'drop' : 'reject');
        void springTo(el, at(centre(peg(from, rest))), { ms: 170 }).then(() => {
          setHand(null);
          setCrew(crew);
        });
      },
    });
  };

  /** Only the first stage that cannot keep up is buried. */
  const jammed = stages.findIndex((s, i) => s.rate * crew[i]! < target);
  const both = g.pitch >= 90;
  return (
    <div ref={root} className={css.root} data-solved={solved || undefined} data-wide={g.wide || undefined}>
      <div className={css.readout} data-ok={pace >= target || undefined} style={{ width: g.width }}>
        <b style={{ '--pace': pace } as React.CSSProperties} aria-hidden>
          <small>/s</small>
        </b>
        <div className={css.gauge} aria-hidden>
          <i style={{ transform: `scaleX(${Math.min(1, (pace / target) * MARK)})` }} />
          <span style={{ left: `${MARK * 100}%` }}>goal {target}/s</span>
        </div>
        {solved && <strong>{Number((pace / throughput(spec, start)).toFixed(1))}x faster</strong>}
        <span className="sr-only" role="status">{`${pace} packets per second, ${target} needed`}</span>
      </div>
      <div ref={line} className={css.line} style={{ width: g.width, height: g.height, '--gear': `${Math.floor(gearSize(g))}px`, '--across': g.body > 80 ? 3 : 2 } as React.CSSProperties}>
        <Hoppers g={g} count={stages.length} />
        <canvas ref={canvas} style={{ width: g.width, height: g.height }} aria-hidden />
        {stages.map((s, i) => {
          const can = s.rate * crew[i]!;
          const busy = Math.min(1, Math.min(target, ...stages.slice(0, i).map((up, k) => up.rate * crew[k]!)) / (can || 1));
          return (
            <div
              key={s.name}
              ref={(el) => void (bodies.current[i] = el)}
              className={css.body}
              data-stage={i}
              data-crew={crew[i]}
              data-slow={can < target || undefined}
              data-jammed={jammed === i || undefined}
              style={{ left: i * g.pitch, top: g.floor - 1, width: g.body + 2, '--spin': can && busy ? `${(1.2 / busy).toFixed(2)}s` : '900s' } as React.CSSProperties}
            >
              <span className={css.name}>{s.name}</span>
              <button
                type="button"
                className={css.seats}
                aria-label={`Take a worker off ${s.name}, ${crew[i]} there`}
                onPointerDown={(e) => grab(e, i)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  e.stopPropagation();
                  send(i, BENCH);
                }}
              >
                {Array.from({ length: SEATS }, (_, k) => <i key={k} data-peg="">{k < crew[i]! && <Gear back={k % 2 > 0} idle={k * s.rate >= target} />}</i>)}
              </button>
              <span className={css.can}>
                <Icon name={can < target ? 'warning' : 'check'} size={12} />
                {can}/s
              </span>
            </div>
          );
        })}
      </div>
      <div className={css.keys}>
        {stages.map((s, i) => (
          <div key={s.name} style={{ width: g.pitch, paddingRight: g.tube }}>
            {both && (
              <button type="button" className="keycap keycap-dark" aria-label={`Take a worker off ${s.name}`} aria-disabled={!crew[i] || undefined} onClick={() => send(i, BENCH)}>
                <Icon name="minus" size={16} />
              </button>
            )}
            <button type="button" className="keycap" data-add={i} aria-label={`Add a worker to ${s.name}`} aria-disabled={spare < 1 || undefined} onClick={() => send(BENCH, i)}>
              <Icon name="plus" size={16} />
            </button>
          </div>
        ))}
      </div>
      <div ref={bench} className={css.bench} data-bench={spare} onPointerDown={(e) => grab(e, BENCH)}>
        <span>{spare > 0 ? 'free' : 'nobody is free'}</span>
        {Array.from({ length: Math.max(0, spare) }, (_, k) => <Gear key={k} />)}
      </div>
      <div ref={carried} className={css.carried} data-held={hand !== null || undefined} aria-hidden>
        <Gear />
      </div>
    </div>
  );
}

/** As large as six of them fit into a machine. */
const gearSize = (g: Line) => {
  const [w, h] = [g.body - 8, g.height - g.floor - (g.wide ? 40 : 52)];
  return g.body > 80 ? Math.min(w / 3, h / 2) : Math.min(w / 2, h / 3);
};

/** Funnels and tubes, behind the packets. The last tube ends in the readout above. */
function Hoppers({ g, count }: { g: Line; count: number }) {
  return (
    <svg viewBox={`0 0 ${g.width} ${g.height}`} aria-hidden>
      {Array.from({ length: count }, (_, s) => {
        const [l, r] = [s * g.pitch + 2, s * g.pitch + g.body];
        const mid = (l + r) / 2;
        const [tube, side, foot] = [r + 3, (s + 1) * g.pitch - 1, g.height - 6];
        // Open towards the next hopper.
        const [up, over] = s === count - 1 ? [-8, -8] : [12, g.rim - 4];
        return (
          <g key={s}>
            <path d={`M${tube} ${up}H${side}V${foot}H${r - 8}v-${g.tube}H${tube}z`} className={css.tube} />
            <path d={`M${tube} ${up}V${foot - g.tube}H${r - 8}M${r - 8} ${foot}H${side}V${over}`} className={css.pipe} />
            <path d={`M${l} ${g.rim}V${g.floor - g.slope}L${mid - g.mouth - 4} ${g.floor + 2}H${mid + g.mouth + 4}L${r} ${g.floor - g.slope}V${g.rim}z`} className={css.hopper} />
            <path d={`M${l} ${g.rim - 5}V${g.floor - g.slope}L${mid - g.mouth - 4} ${g.floor + 2}M${mid + g.mouth + 4} ${g.floor + 2}L${r} ${g.floor - g.slope}V${g.rim - 5}`} className={css.wall} />
          </g>
        );
      })}
    </svg>
  );
}
