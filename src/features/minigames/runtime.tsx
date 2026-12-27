'use client';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { does, faults, type RuntimeSolution, type RuntimeSpec } from '@/game/puzzles/runtime';
import { audio } from '@/lib/audio';
import { center, nearest, springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion, unseen } from '@/lib/motion';
import { frame, type Made, Paints, Pictogram, Product } from './runtime-parts';
import type { MinigameProps } from './types';
import css from './runtime.module.css';

/** How near its socket a cartridge has to come, in px. */
const REACH = 58;
const SMOKE = ['#8a93ad', '#5b6480', '#3b445f'];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const smoke = (x: number, y: number, count: number) => fx.burst(x, y, { count, colors: SMOKE, speed: 70, angle: -Math.PI / 2, spread: 1, gravity: -190, life: 0.9, size: 9 });

/** A machine that crashes halfway. Swap the cartridge that does the wrong thing and it runs through to the end. */
export function RuntimeGame({ spec, equipment, onProgress, onSolve }: MinigameProps<RuntimeSpec, RuntimeSolution>) {
  const { parts, order } = spec;
  const steps = order.length;
  /** Which cartridge is where: the steps of the machine first, then the tray. */
  const [places, setPlaces] = useState(() => {
    const now = [...spec.machine, ...spec.tray];
    const wrong = faults(spec, spec.machine);
    for (const i of wrong.slice(0, Math.min(EFFECTS.assist[equipment.refactor_tool]!, wrong.length - 1))) {
      const from = now.findIndex((id, k) => k >= steps && does(parts[id], order[i]!));
      [now[i], now[from]] = [now[from]!, now[i]!];
    }
    return now;
  });
  /** How many steps the product on the belt has behind it, and the step that wrecked it. */
  const [stage, setStage] = useState(0);
  const [wreck, setWreck] = useState<number | null>(null);
  /** The step known to be at fault. Its lamp stays red until something else is plugged in. */
  const [red, setRed] = useState<number | null>(null);
  const [burnt, setBurnt] = useState<number[]>([]);
  const [crashes, setCrashes] = useState(0);
  const [shipped, setShipped] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const machine = useRef<HTMLDivElement>(null);
  const item = useRef<HTMLDivElement>(null);
  const ticket = useRef<SVGSVGElement>(null);
  const homes = useRef<(HTMLDivElement | null)[]>([]);
  const carts = useRef<(HTMLButtonElement | null)[]>([]);
  const heads = useRef<(HTMLElement | null)[]>([]);
  /** Places whose cartridge is still in the air. The others can be grabbed meanwhile. */
  const busy = useRef(new Set<number>());
  const newest = useRef(places);
  const plugged = useMemo(() => places.slice(0, steps), [places, steps]);
  const wrong = useMemo(() => faults(spec, plugged), [spec, plugged]);
  const total = useMemo(() => faults(spec, spec.machine).length, [spec]);
  const solved = !wrong.length;
  const made = (n: number): Made => Object.fromEntries(plugged.slice(0, n).map((id) => [parts[id]!.kind, parts[id]!.value]));
  const wanted = useMemo((): Made => Object.fromEntries(order.map((p) => [p.kind, p.value])), [order]);
  const view = useMemo(() => frame(wanted), [wanted]);

  // It runs by itself, again and again, and starts over whenever a cartridge changes.
  useLayoutEffect(() => {
    let live = true;
    const hum = audio.loop('run');
    const el = item.current!;
    const first = wrong[0];
    const beat = solved ? Math.min(150, 800 / steps) : 330;
    /** Waits, and then goes on waiting for as long as nobody can see the machine. */
    const rest = async (ms: number) => {
      await wait(ms);
      while (live && unseen(el)) {
        hum.set(0);
        await wait(300);
      }
    };
    const shake = (el: Element | null, px: number, ms: number) =>
      !prefersReducedMotion() && el?.animate([0, -px, px, -px * 0.6, px * 0.4, 0].map((x) => ({ transform: `translate(${x}px,${Math.abs(x) / 3}px)` })), { duration: ms });
    const run = async (round: number) => {
      const again = round > 0;
      const belt = el.parentElement!;
      const left = belt.getBoundingClientRect().left + belt.clientLeft;
      const xs = homes.current.slice(0, steps).map((h) => center(h!).x - left);
      setStage(0);
      setWreck(null);
      for (const a of el.getAnimations()) a.cancel();
      el.style.transform = `translate(${xs[0]! - 90}px,0)`;
      hum.set(0.35);
      for (const [i, x] of xs.entries()) {
        // The wait keeps the pace when the way there takes no time, as with less motion.
        await Promise.all([springTo(el, `translate(${x}px,0)`, { ms: beat * 0.62, easing: 'cubic-bezier(.4,0,.3,1)' }), wait(beat * 0.62)]);
        if (!live) return;
        if (!prefersReducedMotion()) heads.current[i]!.animate([{ transform: 'none' }, { transform: 'translateY(22px)', offset: 0.4 }, { transform: 'none' }], { duration: Math.max(140, beat * 0.6), easing: 'ease-in-out' });
        await rest(beat * 0.2);
        if (!live) return;
        setStage(i + 1);
        const at = center(el);
        if (i === first) {
          hum.set(0);
          setWreck(i);
          setRed(i);
          setBurnt((was) => (was.includes(plugged[i]!) ? was : [...was, plugged[i]!]));
          setCrashes((n) => n + 1);
          // The player has heard it. Every further crash is quieter.
          audio.sfx('error', { gain: again ? 0.25 / round : 1 });
          shake(machine.current, again ? 2 : 6, 300);
          fx.burst(at.x, at.y, { count: again ? 8 : 18, colors: ['#ff6358', '#ffb640', '#e88148'], speed: 240 });
          for (let puff = 0; puff < 4; puff++) {
            smoke(at.x, at.y - 10, again ? 3 : 7);
            const cart = center(carts.current[i]!);
            smoke(cart.x, cart.y - 24, again ? 2 : 5);
            await rest(260);
            if (!live) return;
          }
          await springTo(el, `translate(${x + 26}px,120px) rotate(64deg)`, { ms: 300, easing: 'cubic-bezier(.5,0,.9,.6)' });
          return;
        }
        audio.sfx(solved ? 'test_pass' : 'slide', solved ? { pitch: i * 2 } : { gain: 0.3, pitch: i * 2 });
        fx.burst(at.x, at.y - 24, { count: 4, colors: ['#e8ebf5', '#aab4cf'], speed: 90, size: 4, life: 0.3 });
        await rest(beat * 0.18);
        if (!live) return;
      }
      // Off the belt, in an arc, onto the picture of what was ordered, which is drawn at another scale.
      const [from, to] = [center(el), center(ticket.current!)];
      const end = xs[steps - 1]!;
      const unit = el.clientWidth / 72;
      const grow = ticket.current!.clientWidth / view.size / unit;
      const [dx, dy] = [to.x - from.x, to.y - from.y - (view.y + view.size / 2 - 18) * unit * grow];
      await el.animate(
        [{ transform: `translate(${end}px,0)` }, { transform: `translate(${end + dx * 0.55}px,${Math.min(dy, 0) - 46}px) rotate(18deg) scale(${(1 + grow) / 2})`, offset: 0.55 }, { transform: `translate(${end + dx}px,${dy}px) scale(${grow})` }],
        { duration: prefersReducedMotion() ? 1 : 250, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' },
      ).finished.catch(() => {});
      if (!live) return;
      hum.set(0);
      setShipped(true);
      audio.sfx('stamp');
      fx.burst(to.x, to.y, { count: 30, speed: 320, size: 6 });
    };
    void (async () => {
      for (let n = 0; live; n++) {
        await run(n);
        if (solved) break;
        await rest(260);
      }
      hum.stop();
    })();
    return () => {
      live = false;
      hum.stop();
    };
  }, [plugged, solved, steps, view, wrong]);

  /** The only step that takes this kind of cartridge. */
  const socketOf = (id: number) => order.findIndex((o) => o.kind === parts[id]!.kind);
  /** Two cartridges of the same kind change places: one goes in with a clunk, the other comes flying out. */
  const swap = async (tray: number, step: number) => {
    if (busy.current.has(tray) || busy.current.has(step)) return;
    busy.current.add(tray).add(step);
    const [a, b] = [homes.current[tray]!, homes.current[step]!].map(center) as [{ x: number; y: number }, { x: number; y: number }];
    const [inn, out] = [new DOMMatrix(getComputedStyle(carts.current[tray]!).transform), new DOMMatrix(getComputedStyle(carts.current[step]!).transform)];
    // The newest arrangement, not the one from when the drag began: two fingers can be at work.
    const was = newest.current;
    const next = (newest.current = was.with(tray, was[step]!).with(step, was[tray]!));
    const left = faults(spec, next.slice(0, steps)).length;
    flushSync(() => {
      setPlaces(next);
      setRed(null);
    });
    const [inner, outer] = [carts.current[step]!, carts.current[tray]!];
    outer.style.transform = inner.style.transform = '';
    const still = prefersReducedMotion();
    outer.animate(
      [
        { transform: `translate(${b.x - a.x + out.e}px,${b.y - a.y + out.f}px)`, zIndex: 9 },
        { transform: `translate(${(b.x - a.x) * 0.45}px,${(b.y - a.y) * 0.5 - 54}px) rotate(-38deg)`, zIndex: 9, offset: 0.5 },
        { transform: 'none', zIndex: 9 },
      ],
      { duration: still ? 1 : 340, easing: 'ease-in-out' },
    );
    inner.dataset.fly = '';
    await springTo(inner, 'translate(0,-34px)', { ms: 1 });
    await inner.animate([{ transform: `translate(${a.x - b.x + inn.e}px,${a.y - b.y + inn.f}px) scale(1.06)` }, { transform: 'translate(0,-34px)' }], { duration: still ? 1 : 120, easing: 'ease-out' }).finished.catch(() => {});
    delete inner.dataset.fly;
    audio.sfx('swap');
    await springTo(inner, 'translate(0,0)', { ms: 90, easing: 'cubic-bezier(.5,0,.9,.6)' });
    busy.current.delete(tray);
    busy.current.delete(step);
    if (!still) machine.current?.animate([{ transform: 'none' }, { transform: 'translateY(4px)' }, { transform: 'none' }], { duration: 130 });
    fx.burst(b.x, b.y + 30, { count: 12, colors: ['#ffd35e', '#fff3c4', '#58b0ff'], speed: 170, size: 4 });
    onProgress(Math.max(0, total - left) / total);
    if (!left) onSolve(next.slice(0, steps));
  };

  const hop = (el: HTMLElement | null | undefined) => nudge(el, [{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
  const refuse = (el: HTMLElement, step: number) => {
    const at = center(homes.current[step]!);
    audio.sfx('reject');
    fx.floater(at.x, at.y - 20, 'does not fit', 'var(--color-err)');
    void springTo(el, 'translate(0,0)', { ms: 240 });
  };
  const tap = (place: number) => {
    if (busy.current.has(place) || solved) return;
    if (place >= steps) return void swap(place, socketOf(places[place]!));
    // A part in the machine points at what could replace it.
    audio.sfx('press', { gain: 0.6 });
    for (let k = steps; k < places.length; k++) if (socketOf(places[k]!) === place) hop(carts.current[k]);
  };
  const grab = (e: React.PointerEvent<HTMLButtonElement>, place: number) => {
    if (e.button > 0 || busy.current.has(place) || solved) return;
    const el = e.currentTarget;
    // A second finger on the same cartridge would swap it back.
    if (e.button > 0 || busy.current.has(place) || solved || 'held' in el.dataset) return;
    const home = center(homes.current[place]!);
    const inside = place < steps;
    const kind = socketOf(places[place]!);
    // From the tray into the machine, or the other way round.
    const targets = places.flatMap((_, k) => (k < steps === inside ? [] : [{ k, ...center(homes.current[k]!) }]));
    let near: (typeof targets)[number] | null = null;
    const fits = (k: number) => (inside ? socketOf(places[k]!) === place : k === kind);
    const mark = (next: typeof near) => {
      if (next === near) return;
      if (near) delete homes.current[near.k]!.dataset.near;
      if (next) homes.current[next.k]!.dataset.near = fits(next.k) ? 'fits' : 'no';
      near = next;
    };
    for (const a of el.getAnimations()) a.cancel();
    setHeld(place);
    el.dataset.held = '';
    audio.sfx('grab');
    startDrag(e, {
      onMove({ dx, dy }) {
        const at = nearest(home.x + dx, home.y + dy, targets, REACH * EFFECTS.magnet[equipment.mouse]!);
        mark(at);
        const pull = at && fits(at.k) ? 0.35 : 0;
        el.style.transform = `translate(${dx + (at ? (at.x - home.x - dx) * pull : 0)}px,${dy + (at ? (at.y - 22 - home.y - dy) * pull : 0)}px) rotate(${Math.max(-7, Math.min(7, dx * 0.03))}deg)`;
      },
      onEnd({ tap: still }, lost) {
        const hit = near;
        mark(null);
        setHeld(null);
        delete el.dataset.held;
        // Another finger may have finished the machine meanwhile.
        const cancelled = lost || !faults(spec, newest.current.slice(0, steps)).length;
        if (!cancelled && still) {
          el.style.transform = '';
          return tap(place);
        }
        if (!cancelled && hit && fits(hit.k) && !busy.current.has(hit.k)) return void swap(inside ? hit.k : place, inside ? place : hit.k);
        if (!cancelled && hit && !inside) return refuse(el, hit.k);
        audio.sfx('drop');
        void springTo(el, 'translate(0,0)', { ms: 220 });
      },
    });
  };

  const cart = (place: number) => {
    const id = places[place]!;
    const part = parts[id]!;
    const bad = red === place || (burnt.includes(id) && !order.some((o) => does(part, o)));
    return (
      <div key={place} ref={(el) => void (homes.current[place] = el)} className={css.home} data-held={held === place || undefined} data-wanted={(held !== null && held >= steps && socketOf(places[held]!) === place) || undefined}>
        <button
          ref={(el) => void (carts.current[place] = el)}
          type="button"
          className={css.cart}
          data-kind={part.kind}
          data-part={id}
          data-place={place}
          data-bad={bad || undefined}
          data-red={red === place || undefined}
          aria-label={place < steps ? `Step ${place + 1}: ${part.kind} ${part.value}${red === place ? ', crashes' : ''}` : `Plug in ${part.kind} ${part.value}`}
          onPointerDown={(e) => grab(e, place)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) tap(place);
          }}
        >
          <i className={css.grip} />
          <Pictogram part={part} />
          <small>{part.value}</small>
        </button>
      </div>
    );
  };

  return (
    <div className={css.root} data-solved={solved || undefined}>
      <Paints />
      <div className={css.game} style={{ '--steps': steps } as React.CSSProperties}>
        <div ref={machine} className={css.machine}>
          <div className={css.bay}>{plugged.map((_, i) => cart(i))}</div>
          <div className={css.lip}>
            {order.map((_, i) => {
              const ok = stage > i && wreck !== i;
              return (
                <span key={i} data-lamp={red === i ? 'red' : ok ? 'green' : undefined}>
                  {red === i ? <Icon name="cross" size={16} /> : ok ? <Icon name="check" size={16} /> : null}
                </span>
              );
            })}
          </div>
          <div className={css.line}>
            {order.map((o, i) => <i key={i} ref={(el) => void (heads.current[i] = el)} className={css.head} data-kind={o.kind} style={{ '--i': i } as React.CSSProperties} />)}
            <div ref={item} className={css.item} data-shipped={shipped || undefined}>
              <svg viewBox="-6 -24 72 84" data-wreck={wreck !== null || undefined} aria-hidden>
                <Product made={made(stage)} broken={wreck !== null} />
              </svg>
            </div>
          </div>
          <div className={css.belt} data-stopped={wreck !== null || shipped || undefined}>
            <i />
          </div>
        </div>
        <div className={css.ticket} data-shipped={shipped || undefined}>
          <strong>Order</strong>
          <svg ref={ticket} viewBox={`${view.x} ${view.y} ${view.size} ${view.size}`} role="img" aria-label={`Ordered: ${order.map((o) => o.value).join(', ')}`}>
            <Product made={wanted} ruler />
          </svg>
          <p>
            <span>shipped {shipped ? 1 : 0}</span>
            <span>crashed {crashes}</span>
          </p>
          <Icon name="check" size={44} className={css.stamp} />
        </div>
        <div className={css.tray}>{places.slice(steps).map((_, k) => cart(steps + k))}</div>
      </div>
    </div>
  );
}
