'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { tracePixels } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { type BrokenFunctionSolution, type BrokenFunctionSpec, broken_function } from '@/game/puzzles/broken_function';
import { audio, ladder } from '@/lib/audio';
import { type DragState, nearest, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion, unseen } from '@/lib/motion';
import { Cable, CableRig } from './broken_function-cables';
import css from './broken_function.module.css';
import { Hole, PAINTS, Peg, paintVars } from './broken_function-shapes';
import type { MinigameProps } from './types';

/** Rust along the edge of an input that gets nothing. */
const CRUST = [
  ['.........o##', '...o...o####', '.....o##o###', '..o.########', '....oo###o##', '.....#.o####', '.......o..##'],
  ['...........#', '.o....oo.o##', '...o########', '.....###o###', '...o.#######', '......oo.###', '..........o#'],
  ['.......o.o##', '....o.######', '.o..o###o###', '......######', '....o##.####', '..o....oo###', '.........###'],
].map((rows) => ({ ink: tracePixels(rows, '#'), tone: tracePixels(rows, 'o') }));
const RUST = ['#ab4a38', '#742f34', '#e88148'];
const REACH = 50;
/** Fingers hide what they hold, so a dragged peg floats this far above them. */
const LIFT = 24;
/** A plugged peg gives way after this many px, so a click does not unplug it. */
const GRIP = 14;

/** Outputs and inputs have come apart. Pull each cable over to the socket with the same shape. */
export function BrokenFunctionGame({ spec, equipment, compact, onProgress, onSolve }: MinigameProps<BrokenFunctionSpec, BrokenFunctionSolution>) {
  const { sources, split, target, outputs, inputs, worn, result } = spec;
  const [answer] = useState(() => broken_function.solve(spec));
  /** The socket each cable ends in. */
  const [links, setLinks] = useState<(number | null)[]>(() => answer.map((k, i) => (i < Math.min(EFFECTS.assist[equipment.refactor_tool]!, answer.length - 1) ? k : null)));
  const plugged = useRef(links);
  const [solved, setSolved] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const speech = useRef<HTMLParagraphElement>(null);
  const pegs = useRef<(HTMLElement | null)[]>([]);
  const nozzles = useRef<(HTMLElement | null)[]>([]);
  const sockets = useRef<(HTMLElement | null)[]>([]);
  const rig = useRef<CableRig>(null);
  /** Keyboard play: the socket each peg is hovering in front of. */
  const aims = useRef<(number | null)[]>([]);
  const finale = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reach = REACH * EFFECTS.magnet[equipment.mouse]!;

  const place = (el: Element | null | undefined) => {
    const b = board.current!.getBoundingClientRect();
    const r = el!.getBoundingClientRect();
    return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top };
  };
  const spots = () => sockets.current.slice(0, inputs.length).map((el, k) => ({ ...place(el), k }));
  const home = (c: Cable) => {
    c.goal.x = c.from.x + (board.current!.dataset.compact ? 30 : 42);
    c.goal.y = c.from.y + 9;
    c.seated = c.live = false;
    c.onArrive = undefined;
  };

  useLayoutEffect(() => {
    const r = new CableRig(canvas.current!, outputs.map((o, i) => new Cable(pegs.current[i]!, PAINTS[o.color]!, 5 + ((i * 7) % 6))));
    rig.current = r;
    const measure = () => {
      const { width, height } = board.current!.getBoundingClientRect();
      r.cables.forEach((c, i) => {
        Object.assign(c.from, place(nozzles.current[i]));
        const k = plugged.current[i];
        home(c);
        if (k !== null && k !== undefined) {
          Object.assign(c.goal, place(sockets.current[k]));
          c.seated = c.live = true;
        }
      });
      r.settle();
      r.resize(width, height);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(board.current!);
    // Now and then a loose cable stirs. It would rather be connected.
    const stir = setInterval(() => {
      const loose = r.cables.filter((c) => !c.seated && !c.held);
      const c = loose[(Math.random() * loose.length) | 0];
      if (!c || prefersReducedMotion() || unseen(board.current)) return;
      c.v.y -= 90;
      c.v.x += 60;
      r.wake();
    }, 1900);
    return () => {
      watch.disconnect();
      clearInterval(stir);
      clearTimeout(finale.current);
      r.stop();
      rig.current = null;
    };
    // Positions are read from the page, and the page only changes size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const link = (i: number, k: number | null) => {
    plugged.current = plugged.current.map((v, at) => (at === i ? k : v));
    setLinks(plugged.current);
    const done = plugged.current.filter((v) => v !== null).length;
    onProgress(done / outputs.length);
    return done;
  };
  const burst = (el: Element, options: Parameters<typeof fx.burst>[2]) => {
    const r = el.getBoundingClientRect();
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, options);
  };
  const unplug = (i: number) => {
    const c = rig.current!.cables[i]!;
    c.seated = c.live = false;
    link(i, null);
  };
  const plug = (i: number, k: number) => {
    const c = rig.current!.cables[i]!;
    const socket = sockets.current[k]!;
    const again = plugged.current[i] === k;
    Object.assign(c.goal, place(socket));
    c.seated = true;
    c.onArrive = () => {
      if (again) return audio.sfx('snap', { gain: 0.6 });
      c.live = true;
      const done = link(i, k);
      audio.sfx('connect', { pitch: ladder(done - 1) });
      const { body, light } = PAINTS[outputs[i]!.color]!;
      burst(socket, { count: 16, colors: [body, light, '#fff'], speed: 210, size: 5 });
      burst(socket.parentElement!.lastElementChild!, { count: 12, colors: RUST, speed: 150, size: 6 });
      if (done < outputs.length) return;
      setSolved(true);
      onSolve(plugged.current as number[]);
      rig.current!.surge();
      finale.current = setTimeout(() => {
        burst(screen.current!, { count: 26, speed: 260, size: 6 });
        audio.sfx('test_pass', { pitch: 12, gain: 0.5 });
      }, 560);
    };
    rig.current!.wake();
  };
  const refuse = (i: number, k: number) => {
    const c = rig.current!.cables[i]!;
    const socket = sockets.current[k]!;
    audio.sfx('reject');
    nudge(socket, [{ translate: '0' }, { translate: '5px' }, { translate: '-4px' }, { translate: '2px' }, { translate: '0' }], { duration: 240 });
    socket.dataset.wrong = '';
    setTimeout(() => delete socket.dataset.wrong, 420);
    c.v.x = -620;
    c.v.y = -160;
    home(c);
    rig.current!.wake();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const r = rig.current!;
    const c = r.cables[i]!;
    if (e.button > 0 || solved || c.held) return;
    const el = e.currentTarget;
    const box = board.current!.getBoundingClientRect();
    const all = spots();
    const mine = all[answer[i]!]!;
    const others = all.filter((s) => s !== mine);
    const grip = { x: e.clientX - box.left - c.at.x, y: e.clientY - box.top - c.at.y };
    let marked: Element | null | undefined;
    let ticks = 0;
    const mark = (next?: Element | null) => {
      if (next === marked) return;
      if (marked) delete (marked as HTMLElement).dataset.near;
      if (next) (next as HTMLElement).dataset.near = '';
      marked = next;
    };
    const lift = e.pointerType === 'touch' ? LIFT : 0;
    const tip = ({ x, y, dx, dy }: DragState) => ({
      x: Math.max(20, Math.min(box.width - 20, x - box.left - grip.x)),
      y: Math.max(20, Math.min(box.height - 20, y - box.top - grip.y - lift * Math.min(1, Math.hypot(dx, dy) / 30))),
    });
    c.onArrive = undefined;
    c.held = true;
    c.v.x = c.v.y = 0;
    aims.current[i] = null;
    el.dataset.held = '';
    audio.sfx('grab');
    r.wake();
    startDrag(e, {
      onMove(state) {
        if (!rig.current) return;
        const p = tip(state);
        const d = Math.hypot(mine.x - p.x, mine.y - p.y);
        if (plugged.current[i] !== null && d > GRIP) unplug(i);
        c.v.x = state.vx;
        // The right socket pulls, harder the closer it gets.
        c.pull = d < reach ? (1 - d / reach) ** 0.7 : 0;
        if (c.pull) {
          c.at.x = p.x + (mine.x - p.x) * c.pull;
          c.at.y = p.y + (mine.y - p.y) * c.pull;
          mark(sockets.current[mine.k]);
        } else {
          // A wrong one pushes back, like the same end of two magnets.
          const wrong = nearest(p.x, p.y, others, 44);
          const push = wrong ? 1 - Math.hypot(p.x - wrong.x, p.y - wrong.y) / 44 : 0;
          c.at.x = p.x - push * 20;
          c.at.y = p.y;
          mark(null);
        }
        const out = Math.floor(Math.hypot(c.at.x - c.from.x, c.at.y - c.from.y) / 34);
        if (out > ticks) audio.sfx('rotate_tick', { gain: 0.22, pitch: out });
        ticks = out;
      },
      onEnd(state, cancelled) {
        const p = tip(state);
        delete el.dataset.held;
        mark(null);
        c.held = false;
        c.pull = 0;
        c.v.x = Math.max(-900, Math.min(900, c.v.x)) * 0.4;
        const wrong = nearest(p.x, p.y, others, 30);
        const d = Math.hypot(mine.x - p.x, mine.y - p.y);
        if (!cancelled && d < reach && (!wrong || d < 34)) return plug(i, mine.k);
        if (!cancelled && wrong) return refuse(i, wrong.k);
        audio.sfx('drop');
        home(c);
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const act = e.key === 'Enter' || e.key === ' ';
    const aim = aims.current[i] ?? null;
    if (solved || (!step && !act && !(e.key === 'Escape' && aim !== null))) return;
    e.preventDefault();
    e.stopPropagation();
    if (act && e.repeat) return;
    const c = rig.current!.cables[i]!;
    if (plugged.current[i] !== null) unplug(i);
    if (act && aim !== null) {
      aims.current[i] = null;
      return aim === answer[i] ? plug(i, aim) : refuse(i, aim);
    }
    home(c);
    aims.current[i] = null;
    if (e.key !== 'Escape') {
      const free = inputs.flatMap((_, k) => (plugged.current.includes(k) ? [] : [k]));
      const k = free[(free.indexOf(aim ?? -1) + (step ?? 1) + free.length) % free.length]!;
      const spot = place(sockets.current[k]);
      aims.current[i] = k;
      c.goal.x = spot.x - 40;
      c.goal.y = spot.y;
      speech.current!.textContent = `Input ${k + 1}: ${inputs[k]!.shape}. Enter to plug in.`;
      audio.sfx('rotate_tick');
    }
    rig.current!.wake();
  };
  const onBlur = (i: number) => {
    if (aims.current[i] === null || aims.current[i] === undefined) return;
    aims.current[i] = null;
    home(rig.current!.cables[i]!);
    rig.current!.wake();
  };

  const done = links.filter((k) => k !== null).length;
  const rows = Math.max(inputs.length, outputs.length + sources.length - 1);
  const reading = done === 0 ? 'undefined' : outputs.length - done === 1 ? 'almost' : 'NaN';
  const [row, scale] = rows <= 3 ? [compact ? 54 : 58, 1.24] : rows <= 5 ? [compact ? 46 : 50, 1.12] : [compact ? 40 : 42, 1];
  return (
    <div ref={board} className={css.board} data-compact={compact || undefined} data-solved={solved || undefined} style={{ '--row': `${row}px`, '--scale': scale } as React.CSSProperties}>
      <div className={css.stack}>
        {sources.map((name, b) => (
          <section key={name} className={css.block}>
            <h4 className={css.name}>{name}()</h4>
            {outputs.map((o, i) =>
              i < split === !b && (
                <div key={o.name} className={css.row}>
                  {o.name}
                  <i ref={(el) => void (nozzles.current[i] = el)} className={css.nozzle} />
                </div>
              ),
            )}
          </section>
        ))}
      </div>
      <section className={`${css.block} ${css.target}`}>
        <h4 className={css.name}>{target}()</h4>
        {inputs.map((s, k) => {
          const from = outputs[links.indexOf(k)];
          const spare = solved && !from;
          const paint = PAINTS[s.color]!;
          return (
            <div key={k} className={css.row} data-on={from ? '' : undefined} data-spare={spare || undefined}>
              <span ref={(el) => void (sockets.current[k] = el)} data-in={k} className={css.socket} style={{ '--rim': from || !worn ? paint.body : undefined } as React.CSSProperties}>
                <Hole shape={s.shape} />
              </span>
              <b>{from?.name ?? (spare ? 'unused' : 'undefined')}</b>
              <svg className={css.crust} viewBox="0 0 12 7" shapeRendering="crispEdges" aria-hidden>
                <path d={CRUST[k % 3]!.ink} />
                <path d={CRUST[k % 3]!.tone} />
              </svg>
            </div>
          );
        })}
      </section>
      <div className={css.pipe}><i /></div>
      <div className={css.result}>
        <div ref={screen} className={css.screen}>
          {solved ? <strong>{result.value}<small>{result.unit}</small></strong> : <em key={reading}>{reading}</em>}
        </div>
        <i className={css.lamp} />
      </div>
      <canvas ref={canvas} className={css.canvas} />
      {outputs.map((o, i) => (
        <button
          key={i}
          ref={(el) => void (pegs.current[i] = el)}
          type="button"
          className={css.peg}
          data-out={i}
          data-in-place={links[i] !== null || undefined}
          aria-label={`Cable from ${o.name}, ${o.shape} plug, ${links[i] === null ? 'loose' : `in input ${links[i]! + 1}`}`}
          style={paintVars(PAINTS[o.color]!)}
          onPointerDown={(e) => onPointerDown(e, i)}
          onKeyDown={(e) => onKeyDown(e, i)}
          onBlur={() => onBlur(i)}
        >
          <Peg shape={o.shape} />
        </button>
      ))}
      <p ref={speech} className="sr-only" aria-live="polite" />
    </div>
  );
}
