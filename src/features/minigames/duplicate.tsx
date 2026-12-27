'use client';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/icons';
import { TokenSpan } from '@/features/debugging/code-lines';
import { tokenize } from '@/game/code/tokenize';
import { EFFECTS } from '@/game/config/equipment';
import { type DuplicateSolution, type DuplicateSpec, copiesIn, difference } from '@/game/puzzles/duplicate';
import { audio } from '@/lib/audio';
import { springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge, prefersReducedMotion } from '@/lib/motion';
import css from './duplicate.module.css';
import type { MinigameProps } from './types';

/** How a careless paste leaves a slab lying: shifted a little, turned a little. */
const LEAN = [[0, 0], [-8, 0.6], [7, -0.55], [-4, -0.4], [9, 0.5], [-7, 0.35]] as const;
/** A slab is gone after this many px, or sooner when it is thrown at this many px per second. Better mice need less of both. */
const REACH = 130;
const THROW = 420;
const RUST = ['#742f34', '#ab4a38', '#e88148', '#f0a8c8'];
const DUST = ['#47202b', '#742f34', '#7f8bab'];
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

/** A slab's position in the hand and what the hand gives it at the moment of release. */
interface Hand {
  x: number;
  y: number;
  tilt: number;
  vx: number;
  vy: number;
  /** Which way it turns: pushing above the middle rolls it forwards, below the middle backwards. */
  spin: number;
}

/** The same block was pasted again and again. Fling the exact copies off the bench; anything different comes back. */
export function DuplicateGame({ spec, equipment, onProgress, onSolve }: MinigameProps<DuplicateSpec, DuplicateSolution>) {
  const { slabs } = spec;
  const copies = copiesIn(spec);
  const [gone, setGone] = useState<number[]>(() => copies.slice(0, Math.min(EFFECTS.assist[equipment.refactor_tool]!, copies.length - 1)));
  /** Lookalikes that proved to be different, in the order they came back. */
  const [kept, setKept] = useState<number[]>([]);
  const [flash, setFlash] = useState(0);
  const thrown = useRef(gone);
  /** The bench is as tall as the stack it starts with. Slabs that a tool removed beforehand need no room. */
  const [height] = useState(slabs.length - gone.length);
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLElement | null)[]>([]);
  const twins = useRef(new Map<HTMLElement, HTMLElement>());
  const magnet = EFFECTS.magnet[equipment.mouse]!;
  const solved = gone.length === copies.length;
  const latest = kept.at(-1);

  useEffect(() => {
    const air = twins.current;
    return () => air.forEach((twin) => twin.remove());
  }, []);
  const putDown = (el: HTMLElement) => {
    twins.current.get(el)?.remove();
    twins.current.delete(el);
    el.style.opacity = '';
    el.style.pointerEvents = '';
  };
  /** Hands out a twin above the whole page, so nothing cuts the slab off at the edge of the bench. The real one keeps its place, unseen. */
  const lift = (el: HTMLElement) => {
    putDown(el);
    const twin = el.cloneNode(true) as HTMLElement;
    const r = el.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = el;
    const { fontSize, paddingBlock } = getComputedStyle(el);
    twin.dataset.twin = '';
    twin.ariaHidden = 'true';
    Object.assign(twin.style, { left: `${r.left + (r.width - w) / 2}px`, top: `${r.top + (r.height - h) / 2}px`, width: `${w}px`, height: `${h}px`, fontSize, paddingBlock });
    twin.style.setProperty('--x', '0px');
    twin.style.setProperty('--tint', getComputedStyle(el).getPropertyValue('--tint'));
    document.body.append(twin);
    el.style.opacity = '0';
    twins.current.set(el, twin);
    return twin;
  };

  const toss = (i: number, twin: HTMLElement, { x, y, tilt, vx, vy, spin }: Hand) => {
    const el = els.current[i]!;
    const drop = el.offsetHeight;
    const hole = el.getBoundingClientRect();
    const calm = prefersReducedMotion();
    audio.sfx('fling', { pan: Math.sign(vx) * 0.5 });
    fx.burst(hole.left + hole.width / 2 + x, hole.top + drop / 2 + y, { count: 22, colors: RUST, angle: vx > 0 ? 0 : Math.PI, spread: 0.7, speed: 460, size: 6 });
    // Momentum, gravity, spin.
    const speed = Math.sign(vx) * Math.min(3200, Math.max(1150, Math.abs(vx)));
    const rise = clamp(vy, 900) - 260;
    const flight = Array.from({ length: 15 }, (_, k) => {
      const t = (k / 14) * 0.85;
      return { transform: `translate(${x + speed * t}px,${y + rise * t + 1500 * t * t}px) rotate(${tilt + spin * 420 * t}deg)`, opacity: k < 11 ? 1 : (14 - k) / 4 };
    });
    twin.animate(calm ? [{ opacity: 0 }] : flight, { duration: calm ? 80 : 850, fill: 'forwards' }).onfinish = () => twin.remove();

    thrown.current = [...thrown.current, i];
    flushSync(() => setGone(thrown.current));
    // Everything above the hole falls into it. The offsets add up, so a second slab may leave while the first gap is still closing.
    const above = els.current.slice(0, i).reverse().filter((s) => s !== null);
    if (!calm) above.forEach((s, order) => s.animate(
      [
        { translate: `0 ${-drop}px`, easing: 'cubic-bezier(.55,0,.9,.55)' },
        { translate: '0 0', offset: 0.6, easing: 'cubic-bezier(.2,.6,.5,1)' },
        { translate: '0 -6px', offset: 0.79, easing: 'cubic-bezier(.5,0,.8,.4)' },
        { translate: '0 0' },
      ],
      { duration: 330, delay: order * 26, fill: 'backwards', composite: 'add' },
    ));
    setTimeout(() => {
      audio.sfx('drop');
      for (const [at, angle] of [[hole.left + 24, Math.PI], [hole.right - 24, 0]] as const) {
        fx.burst(at, hole.bottom - 4, { count: 8, colors: DUST, angle, spread: 0.5, speed: 160, size: 4, life: 0.4, gravity: 120 });
      }
    }, 200);
    onProgress(thrown.current.length / copies.length);
    if (thrown.current.length < copies.length) return;
    onSolve(thrown.current);
    // The checks pop up from the bottom, in step with the CSS.
    els.current.filter((s) => s !== null).reverse().forEach((s, rank) => {
      const r = s.getBoundingClientRect();
      setTimeout(() => fx.burst(r.right - 28, r.top + r.height / 2, { count: 12, speed: 210 }), 270 + rank * 70);
    });
  };

  const comeBack = (i: number, twin: HTMLElement, { x, y, tilt, vx, spin }: Hand) => {
    const el = els.current[i]!;
    const way = Math.sign(vx);
    const far = way * Math.min(300, stage.current!.clientWidth * 0.5);
    el.style.pointerEvents = 'none';
    audio.sfx('fling', { gain: 0.45, pan: way * 0.5 });
    // Out along the top of a loop, back along the bottom, one full turn on the way.
    const loop = Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      const turn = t * t * (3 - 2 * t);
      return { transform: `translate(${x * (1 - t) + far * Math.sin(Math.PI * t)}px,${y * (1 - t) - 64 * Math.sin(2 * Math.PI * t)}px) rotate(${tilt * (1 - t) + Math.sign(spin) * 360 * turn}deg)` };
    });
    void twin.animate(loop, { duration: prefersReducedMotion() ? 1 : 620 }).finished.then(() => {
      putDown(el);
      audio.sfx('reject');
      setKept((now) => [...now.filter((k) => k !== i), i]);
      setFlash((n) => n + 1);
      nudge(el, [{ transform: `translateX(${way * -9}px)` }, { transform: `translateX(${way * 4}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }, () => {});
  };

  const grab = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    // A second finger would lift a second twin, and nobody would ever put the first one down.
    if (solved || e.button > 0 || 'held' in el.dataset) return;
    if (i === 0) {
      e.preventDefault();
      audio.sfx('reject', { gain: 0.6 });
      nudge(el, [{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 180 });
      return;
    }
    const r = el.getBoundingClientRect();
    const lever = clamp(((r.top + r.height / 2 - e.clientY) / r.height) * 2, 1);
    const roll = lever >= 0 ? 1 : -1;
    const reach = Math.min(REACH, stage.current!.clientWidth * 0.3) / magnet;
    // Slabs lying against this one get dragged along a little.
    const rubbed = [els.current.slice(1, i).findLast((s) => s), els.current.slice(i + 1).find((s) => s)].filter((s) => !!s);
    const twin = lift(el);
    el.dataset.held = '';
    const { dataset } = stage.current!;
    dataset.busy = '';
    audio.sfx('grab');
    twin.animate([{ scale: 1 }, { scale: 1.03 }], { duration: prefersReducedMotion() ? 1 : 100, fill: 'forwards' });
    // Between its neighbours it can only slide; the further out it is, the freer it moves.
    const pose = (dx: number, dy: number) => ({ x: dx, y: dy * Math.min(1, 0.2 + Math.abs(dx) / 220), tilt: clamp(dx * 0.03, 8) * roll });
    startDrag(e, {
      still: true,
      onMove({ dx, dy }) {
        const { x, y, tilt } = pose(dx, dy);
        twin.style.transform = `translate(${x}px,${y}px) rotate(${tilt}deg)`;
        for (const s of rubbed) s.style.transform = `translateX(${clamp(dx * 0.06, 7)}px)`;
        const side = Math.abs(dx) > reach ? (dx > 0 ? 'right' : 'left') : undefined;
        if (side === dataset.armed) return;
        if (side) {
          audio.sfx('rotate_tick');
          dataset.armed = twin.dataset.armed = side;
        } else {
          delete dataset.armed;
          delete twin.dataset.armed;
        }
      },
      onEnd({ dx, dy, vx, vy, tap }, cancelled) {
        delete el.dataset.held;
        delete dataset.busy;
        delete dataset.armed;
        delete twin.dataset.armed;
        for (const s of rubbed) void springTo(s, 'translateX(0)', { ms: 220 });
        const way = Math.sign(dx);
        const speed = vx * way;
        if (!cancelled && ((Math.abs(dx) > reach && speed > -300) || (Math.abs(dx) > 22 && speed > THROW / magnet))) {
          return (copies.includes(i) ? toss : comeBack)(i, twin, { ...pose(dx, dy), vx: way * Math.max(speed, 1), vy, spin: way * roll * (0.55 + Math.abs(lever) * 0.6) });
        }
        audio.sfx('drop', { gain: 0.6 });
        const home = el.getBoundingClientRect();
        void springTo(twin, `translate(${home.left - r.left}px,${home.top - r.top}px)`, { ms: 220 }).then(() => {
          if (twins.current.get(el) !== twin) return;
          putDown(el);
          // A plain tap shows which way it wants to go.
          if (tap) nudge(el, [{ transform: 'none' }, { transform: 'translateX(22px) rotate(.8deg)' }, { transform: 'translateX(-22px) rotate(-.8deg)' }, { transform: 'none' }], { duration: 300, easing: 'ease-in-out' });
        });
      },
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    const way = { ArrowLeft: -1, ArrowRight: 1, Enter: 1, ' ': 1, Delete: 1 }[e.key];
    if (!step && !way) return;
    e.preventDefault();
    const neighbour = (s: number) => {
      let j = i + s;
      while (j > 0 && j < slabs.length && !els.current[j]) j += s;
      return els.current[j];
    };
    if (step) return neighbour(step)?.focus();
    const el = e.currentTarget;
    if (solved || i === 0 || e.repeat || twins.current.has(el)) return;
    const next = neighbour(1) ?? neighbour(-1);
    (copies.includes(i) ? toss : comeBack)(i, lift(el), { x: 0, y: 0, tilt: 0, vx: way! * 1500, vy: 0, spin: way! });
    if (!els.current[i]) next?.focus();
  };

  const standing = slabs.flatMap((lines, i) => (gone.includes(i) ? [] : [{ lines, i }]));
  return (
    <div ref={stage} className={css.stage} data-target="duplicate" data-solved={solved ? '' : undefined}>
      {(['left', 'right'] as const).map((side) => (
        <span key={side} className={css.exit} data-side={side}><Icon name={`arrow_${side}`} size={32} /></span>
      ))}
      <div
        className={css.stack}
        data-tall={height > 5 ? '' : undefined}
        style={{ '--cols': Math.max(...slabs.flat().map((l) => l.length)), '--slabs': height, '--lines': slabs[0]!.length } as React.CSSProperties}
      >
        {standing.map(({ lines, i }, rank) => {
          const odd = kept.includes(i) ? difference(slabs[0]!, lines) : null;
          const seen = i === 0 && latest !== undefined ? difference(slabs[0]!, slabs[latest]!) : null;
          const mark = odd ?? (seen && { ...seen, length: seen.was });
          const [x, turn] = LEAN[i]!;
          return (
            <button
              key={i}
              ref={(el) => void (els.current[i] = el)}
              type="button"
              className={css.slab}
              data-slab={i}
              data-original={i === 0 ? '' : undefined}
              data-kept={odd ? '' : undefined}
              aria-label={`${i === 0 ? 'The original' : odd ? 'Different, keep it' : `Block ${i}, throw it away with left or right`}: ${lines.join(' ')}`}
              style={{ '--x': `${x}px`, '--r': `${turn}deg`, '--flip': i % 2 ? -1 : 1, '--rank': standing.length - 1 - rank } as React.CSSProperties}
              onPointerDown={(e) => grab(e, i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {i === 0 ? <><i className={css.bolt} /><i className={css.bolt} /></> : <span className={css.grip} />}
              <span className={css.code}>
                {lines.map((text, l) => <span key={l} className={css.line}>{tokenize(text).map((t) => <TokenSpan key={t.col} token={t} />)}</span>)}
                {mark && <span key={i === 0 || i === latest ? flash : 0} className={css.mark} style={{ '--line': mark.line, '--col': mark.col, '--length': mark.length } as React.CSSProperties} />}
              </span>
              {i === 0 && <span className={css.tag}><Icon name="lock" size={12} />original</span>}
              {odd && !solved && <span className={css.tag}>different</span>}
              {solved && <span className={css.ok}><Icon name="check" size={24} /></span>}
            </button>
          );
        })}
      </div>
      <div className={css.shelf} />
    </div>
  );
}
