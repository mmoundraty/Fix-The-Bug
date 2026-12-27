'use client';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { EFFECTS } from '@/game/config/equipment';
import type { MemoryLeakSolution, MemoryLeakSpec } from '@/game/puzzles/memory_leak';
import { audio } from '@/lib/audio';
import { startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { prefersReducedMotion } from '@/lib/motion';
import { glass, jointAt, type Plant, plantSize, runPlant, tankAt, tub } from './memory_leak-plant';
import type { MinigameProps } from './types';
import css from './memory_leak.module.css';

/** Below this width the gauge sits on top of the plant instead of beside it. */
const NARROW = 640;
/** The last part of a weld is bright enough to let go early. Steadier hands (a better mouse) make it longer. */
const BAND = 0.22;

const arc = (r: number, from: number, to: number) => {
  const at = (share: number) => {
    const a = ((-128 + share * 256 - 90) * Math.PI) / 180;
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  };
  return `M${at(from)}A${r} ${r} 0 ${(to - from) * 256 > 180 ? 1 : 0} 1 ${at(to)}`;
};

/** Memory sprays from cracked joints. Hold the torch on each until it seals. */
export function MemoryLeakGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<MemoryLeakSpec, MemoryLeakSolution>) {
  const { tanks, joints, leaks } = spec;
  const [sealed, setSealed] = useState(() => leaks.slice(0, Math.min(EFFECTS.assist[equipment.refactor_tool]!, leaks.length - 1)).map((l) => l.joint));
  const [held, setHeld] = useState<number | null>(null);
  const [narrow, setNarrow] = useState(compact);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gauge = useRef<HTMLDivElement>(null);
  const needle = useRef<SVGGElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const pipes = useRef<SVGSVGElement>(null);
  const els = useRef<(SVGGElement | null)[]>([]);
  /** How many fingers are on each joint. */
  const fingers = useRef<Record<number, number>>({});
  const plant = useRef<ReturnType<typeof runPlant>>(null);
  const p = plantSize(narrow);
  const band = 1 - BAND * EFFECTS.magnet[equipment.mouse]!;
  const done = sealed.length === leaks.length;
  const leaking = joints.map((_, j) => !sealed.includes(j) && leaks.some((l) => l.joint === j && l.after <= sealed.length));

  const seal = useEffectEvent((j: number, early: boolean, x: number, y: number) => {
    const order = [...sealed, j];
    setSealed(order);
    setHeld(null);
    audio.sfx('weld_seal', { pitch: early ? 5 : 0 });
    if (early) fx.floater(x, y - 46, 'clean weld', 'var(--color-fix)');
    if (!prefersReducedMotion()) pipes.current?.animate([{ transform: 'none' }, { transform: 'translate(0,4px)' }, { transform: 'translate(0,-2px)' }, { transform: 'none' }], { duration: 170 });
    onProgress(order.length / leaks.length);
    if (order.length < leaks.length) return;
    plant.current?.relief();
    onSolve(order);
  });
  const tellLeaks = useEffectEvent(() => plant.current?.leak(leaking));
  const keepWelding = useEffectEvent(() => held !== null && plant.current?.hold(held));

  useEffect(() => {
    const flow = runPlant(
      spec, plantSize(narrow),
      { canvas: canvas.current!, joints: els.current, needle: needle.current!, readout: readout.current!, gauge: gauge.current! },
      band, (...hit) => seal(...hit),
    );
    plant.current = flow;
    tellLeaks();
    // The torch may be burning while a phone is turned.
    keepWelding();
    return flow.stop;
  }, [spec, narrow, band]);
  // Every seal raises the pressure somewhere else.
  useEffect(() => tellLeaks(), [sealed]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => setNarrow(root.current!.clientWidth < NARROW));
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  const hold = (j: number) => {
    if (done) return;
    if (plant.current?.hold(j)) return setHeld(j);
    audio.sfx('press', { gain: 0.5, pitch: 7 });
  };
  /** Two thumbs can be on two joints. Letting go of one leaves the torch on the other. */
  const release = (j: number) => {
    setHeld((now) => (now === j ? null : now));
    plant.current?.release(j);
  };

  const torch = held === null ? null : jointAt(p, joints[held]!);
  return (
    <div ref={root} className={css.root} data-narrow={narrow || undefined} data-done={done || undefined}>
      <div className={css.plant} style={{ aspectRatio: `${p.w} / ${p.h}`, '--w': `${p.w}px` } as React.CSSProperties}>
        <svg ref={pipes} viewBox={`0 0 ${p.w} ${p.h}`}>
          {joints.map((pair, j) => <Pipe key={j} p={p} pair={pair} />)}
          {tanks.map((t, i) => <Tank key={i} p={p} i={i} name={t.name} />)}
          <Tub p={p} />
          {joints.map((pair, j) => {
            const { x, y, upright } = jointAt(p, pair);
            const state = sealed.includes(j) ? 'sealed' : leaking[j] ? 'leaking' : 'sound';
            return (
              <g
                key={j}
                ref={(el) => void (els.current[j] = el)}
                className={css.joint}
                data-joint={j}
                data-state={state}
                data-held={held === j || undefined}
                transform={`translate(${x} ${y})`}
                role="button"
                tabIndex={state === 'leaking' ? 0 : -1}
                aria-label={`${state === 'leaking' ? 'Leaking joint, hold to seal' : state === 'sealed' ? 'Sealed joint' : 'Sound joint'}, between ${tanks[pair[0]]!.name} and ${tanks[pair[1]]!.name}`}
                onPointerDown={(e) => {
                  if (e.button > 0) return;
                  fingers.current[j] = (fingers.current[j] ?? 0) + 1;
                  startDrag(e, { onEnd: () => --fingers.current[j]! || release(j) });
                  hold(j);
                }}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.repeat) hold(j);
                }}
                onKeyUp={(e) => (e.key === 'Enter' || e.key === ' ') && release(j)}
                onBlur={() => release(j)}
              >
                <Joint upright={upright} scale={p.joint} band={band} />
              </g>
            );
          })}
          {torch && (
            <g transform={`translate(${torch.x} ${torch.y}) rotate(42)`} className={css.torch}>
              <g>
                <path d="M4 0C14-8 24-8 33-6V6C24 8 14 8 4 0z" className={css.flame} />
                <path d="M12 0C18-4 25-4 33-3V3C25 4 18 4 12 0z" className={css.core} />
                <path d="M32-7h14v14h-14z" fill="#8d9cc9" />
                <path d="M46-5h16V5h-16z" fill="#5a6896" />
                <rect x="60" y="-11" width="74" height="24" rx="7" fill="#a2987f" />
                <rect x="60" y="-13" width="74" height="22" rx="7" fill="#efe9da" />
                <path d="M74-13h6v22h-6zM86-13h6v22h-6z" fill="var(--tint)" />
              </g>
            </g>
          )}
        </svg>
        <canvas ref={canvas} aria-hidden />
      </div>
      <div ref={gauge} className={css.gauge} aria-hidden>
        <svg viewBox="-68 -66 136 140">
          <circle r="64" cy="7" fill="#151b2f" />
          <circle r="64" className={css.bezel} />
          <circle r="53" fill="#efe9da" />
          <path d={arc(43, 0, 0.5)} stroke="#3fae77" />
          <path d={arc(43, 0.5, 0.75)} stroke="#f0a428" />
          <path d={arc(43, 0.75, 1)} stroke="#d8483c" />
          {Array.from({ length: 9 }, (_, i) => <path key={i} d="M0-49v13" className={css.tick} transform={`rotate(${-128 + i * 32})`} />)}
          <g ref={needle} className={css.needle}>
            <path d="M-4 12L-2.5-40h5L4 12z" />
          </g>
          <circle r="9" fill="#2a2723" />
          <circle r="4" cy="-1" fill="#8b816a" />
        </svg>
        <p>
          <b>
            <span ref={readout}>2.12</span> GB
          </b>
          <small>{done ? 'and falling' : 'of 4 GB, climbing'}</small>
        </p>
      </div>
    </div>
  );
}

function Tank({ p, i, name }: { p: Plant; i: number; name: string }) {
  const { x, y } = tankAt(p, i);
  const g = glass(p);
  return (
    <g transform={`translate(${x} ${y})`} className={css.tank}>
      <rect y="7" width={p.tw} height={p.th} rx="12" className={css.under} />
      <rect width={p.tw} height={p.th} rx="12" className={css.body} />
      <path d={`M12 1.5H${p.tw - 12}`} className={css.shine} />
      <text x={p.tw / 2} y="15.5">{name}</text>
      <rect x={g.x - 2} y={g.y - 2} width={g.w + 4} height={g.h + 4} rx="5" className={css.glass} />
    </g>
  );
}
function Pipe({ p, pair }: { p: Plant; pair: [number, number] }) {
  const { x, y, upright } = jointAt(p, pair);
  const [long, thick] = [(upright ? p.gy : p.gx) + 16, p.pipe];
  const box = (inset: number, size: number) => (upright ? { x: x - thick / 2 + inset, y: y - long / 2, width: size, height: long } : { x: x - long / 2, y: y - thick / 2 + inset, width: long, height: size });
  return (
    <>
      <rect {...box(0, thick + 5)} fill="#1b2340" />
      <rect {...box(0, thick)} fill="#5e6e9f" />
      <rect {...box(thick * 0.62, thick * 0.38)} fill="#46547f" />
      <rect {...box(3, 4)} fill="#93a4d6" />
    </>
  );
}
function Tub({ p }: { p: Plant }) {
  const { x, y, w, h } = tub(p);
  const [l, r, b] = [x - 9, x + w + 9, y + h];
  return (
    <>
      <path d={`M${l} ${y - 4}V${b + 9}H${r}V${y - 4}`} fill="#151c33" />
      <rect x={x} y={y - 4} width={w} height={h + 4} fill="#0b1020" />
      <path d={`M${l} ${y - 6}h9V${b}H${r - 9}V${y - 6}h9V${b + 1}q0 7-7 7H${l + 7}q-7 0-7-7z`} className={css.tub} />
      <path d={`M${p.w / 2 - 22} ${b}h44M${p.w / 2 - 14} ${b + 4}h28`} stroke="#0b1020" strokeWidth="3" />
    </>
  );
}
/** Two flanges and the seam between them, drawn for a pipe that lies flat. On an upright pipe x and y change places. */
function Joint({ upright, scale, band }: { upright: boolean; scale: number; band: number }) {
  const plate = (x: number, props: React.SVGProps<SVGRectElement>) => (upright ? <rect y={x} x={-24} height={14} width={48} rx={4} {...props} /> : <rect x={x} y={-24} width={14} height={48} rx={4} {...props} />);
  const both = (props: React.SVGProps<SVGRectElement>) => [plate(-16, props), plate(2, props)].map((el, i) => <g key={i}>{el}</g>);
  const turned = upright ? 'matrix(0 1 1 0 0 0)' : undefined;
  return (
    <>
      <circle r={34 * scale} className={css.hit} data-hit="" />
      <g transform={`scale(${scale})`}>
        <g className={css.shaking}>
          {both({ className: css.side, transform: 'translate(0 5)' })}
          {both({ className: css.plate })}
          {[[-9, -16], [9, -16], [-9, 16], [9, 16]].map(([x, y], i) => <circle key={i} cx={upright ? y : x} cy={upright ? x : y} r="3.2" className={css.bolt} />)}
          <path transform={turned} d="M0-22V22" className={css.seam} />
          <path transform={turned} d="M-1-24l6 8-11 7 9 8-8 8 10 7-4 10" className={css.crack} />
          <g className={css.hot}>{both({})}</g>
          <g className={css.bead}>
            {[-18, -10.8, -3.6, 3.6, 10.8, 18].map((at) => <circle key={at} cx={upright ? at : 0} cy={upright ? 0 : at} r="6" />)}
          </g>
        </g>
      </g>
      <g className={css.ring} transform={`rotate(-90) scale(${scale})`}>
        <circle r="37" />
        <circle r="37" pathLength="100" strokeDasharray={`${(1 - band) * 100} 200`} strokeDashoffset={-band * 100} className={css.band} />
        <circle r="37" pathLength="100" className={css.fill} />
      </g>
      <circle r={41 * scale} className={css.focus} />
    </>
  );
}
