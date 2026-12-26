'use client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { GRID, jobs, PAINTS, type UiBugSolution, type UiBugSpec, type UiPiece } from '@/game/puzzles/ui_bug';
import { audio } from '@/lib/audio';
import { nearest, springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { nudge } from '@/lib/motion';
import { FACES } from './ui_bug-faces';
import type { MinigameProps } from './types';
import css from './ui_bug.module.css';

/** How near its outline a piece has to come, in px, before the outline pulls. */
const REACH = 34;
const RUST = ['#ab4a38', '#742f34', '#e88148'];
const TINTS: Record<(typeof PAINTS)[number], string[]> = {
  mint: ['#7fdcb5', '#3d8f6d'], coral: ['#ff8a73', '#b04a38'], sky: ['#7cc0ff', '#3a78b5'], lemon: ['#ffd76a', '#b3872a'], grape: ['#b09cff', '#6652bd'],
};
const TOASTS = ['It works. Nobody touch it.', 'Works on my machine.', 'It was a CSS thing.', 'Saved. For real this time.'];
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const titled = ({ kind, label }: UiPiece) => (kind === 'button' ? `${label} button` : `${kind[0]!.toUpperCase()}${kind.slice(1)}`);
const css3 = (x: number, y: number, turn = 0) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${turn.toFixed(2)}deg)`;

/** A screen has slid apart. Put its pieces back on their outlines and repaint what has the wrong colour. */
export function UiBugGame({ spec, equipment, onProgress, onSolve }: MinigameProps<UiBugSpec, UiBugSolution>) {
  const { pieces, slots } = spec;
  const [todo] = useState(() => {
    const all = jobs(spec);
    return { all: all.length, left: all.slice(Math.min(EFFECTS.assist[equipment.refactor_tool]!, all.length - 1)) };
  });
  const [loose, setLoose] = useState(() => pieces.map((_, i) => todo.left.some((j) => j.piece === i && j.what === 'slip')));
  /** How often each piece was painted, or null if its colour was never wrong. */
  const [coats, setCoats] = useState(() => pieces.map((_, i): number | null => (todo.left.some((j) => j.piece === i && j.what === 'coats') ? 0 : null)));
  const [act, setAct] = useState<'broken' | 'whole' | 'alive'>('broken');
  const screen = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLElement | null)[]>([]);
  const outlines = useRef<(HTMLElement | null)[]>([]);
  const cursor = useRef<SVGSVGElement>(null);
  const done = useRef(todo.all - todo.left.length);
  const reach = REACH * EFFECTS.magnet[equipment.mouse]!;

  const paintOf = (i: number, coat = coats[i]!) => {
    const { coats: list, paint } = pieces[i]!;
    return coat === null || !list ? paint : list[Math.max(0, coat) % list.length]!;
  };
  /** Nothing but the magnet and the player move pieces, so where they are is read from the page. */
  const where = (el: HTMLElement) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: m.e, y: m.f, turn: (Math.atan2(m.b, m.a) * 180) / Math.PI };
  };
  /** Centres of all outlines that are still empty, and of the piece itself when it is home. Relative to the screen. */
  const layout = (i: number) => {
    const { clientWidth, clientHeight } = screen.current!;
    const [cw, ch] = [clientWidth / GRID.cols, clientHeight / GRID.rows];
    const centre = (s: number) => ({ s, x: (slots[s]!.x + slots[s]!.w / 2) * cw, y: (slots[s]!.y + slots[s]!.h / 2) * ch });
    return { home: centre(pieces[i]!.home), targets: pieces.flatMap((p, k) => (loose[k] ? [centre(p.home)] : [])) };
  };
  /** The nearest place to (x, y) where a hand can still get hold of the piece. */
  const within = (i: number, x: number, y: number) => {
    const { home } = layout(i);
    const [room, view] = [screen.current!.parentElement!.parentElement!.getBoundingClientRect(), screen.current!.getBoundingClientRect()];
    const keep = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    return {
      x: keep(home.x + x, room.left - view.left + 24, room.right - view.left - 24) - home.x,
      y: keep(home.y + y, room.top - view.top + 24, room.bottom - view.top - 24) - home.y,
    };
  };
  // Turning a phone shrinks the surface under a piece that was put down at its edge.
  const fetchBack = useEffectEvent(() =>
    els.current.forEach((el, i) => {
      if (!el || !loose[i] || 'held' in el.dataset) return;
      const from = where(el);
      const to = within(i, from.x, from.y);
      if (Math.hypot(to.x - from.x, to.y - from.y) > 1) el.style.transform = css3(to.x, to.y, from.turn);
    }),
  );
  useEffect(() => {
    const observer = new ResizeObserver(fetchBack);
    observer.observe(screen.current!);
    return () => observer.disconnect();
  }, []);
  const finish = () => {
    done.current++;
    onProgress(done.current / todo.all);
    if (done.current < todo.all) return;
    setAct('whole');
    onSolve({ slots: pieces.map((p) => p.home), paints: pieces.map((p) => p.paint ?? -1) });
  };

  const land = (i: number, el: HTMLElement) => {
    audio.sfx('snap');
    setLoose((was) => was.with(i, false));
    void springTo(el, css3(0, 0), { ms: 180 }).then(() => {
      const b = el.getBoundingClientRect();
      for (const [x, y] of [[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]] as const) {
        fx.burst(x, y, { count: 5, speed: 150, size: 5, life: 0.45, angle: Math.atan2(y - b.top - b.height / 2, x - b.left - b.width / 2), spread: 0.9 });
      }
      finish();
    });
  };
  /** Wrong outline: say what is wrong with the fit, and go back. */
  const refuse = (i: number, el: HTMLElement, s: number, back: ReturnType<typeof where>) => {
    const [have, want] = [slots[pieces[i]!.home]!, slots[s]!];
    const wide = have.w - want.w;
    const tall = have.h - want.h;
    const b = outlines.current[s]!.getBoundingClientRect();
    audio.sfx('reject');
    fx.floater(b.left + b.width / 2, b.top + b.height / 2, Math.abs(wide) >= Math.abs(tall) ? (wide > 0 ? 'too wide' : 'too narrow') : tall > 0 ? 'too tall' : 'too short', 'var(--color-err)');
    void springTo(el, css3(back.x, back.y, back.turn), { ms: 240 });
  };
  const repaint = (i: number, x: number, y: number) => {
    const el = els.current[i]!;
    const b = el.getBoundingClientRect();
    el.style.setProperty('--tx', `${x - b.left}px`);
    el.style.setProperty('--ty', `${y - b.top}px`);
    const coat = coats[i]! + 1;
    const right = paintOf(i, coat) === pieces[i]!.paint;
    setCoats((was) => was.with(i, coat));
    audio.sfx(right ? 'connect' : 'press', { pitch: right ? 0 : coat * 3 });
    fx.burst(x, y, { count: right ? 18 : 9, colors: TINTS[PAINTS[paintOf(i, coat)!]!], speed: right ? 230 : 150, size: 6, gravity: 700 });
    if (right) finish();
  };
  /** A tap does whatever can be done by tapping: paint, or point out where the piece wants to go. */
  const tap = (i: number, x: number, y: number) => {
    const { coats: list, paint, home } = pieces[i]!;
    if (list && coats[i] !== null && paintOf(i) !== paint) return repaint(i, x, y);
    audio.sfx('press', { gain: 0.6 });
    if (loose[i]) nudge(outlines.current[home], [{ scale: 1 }, { scale: 1.06 }, { scale: 0.99 }, { scale: 1 }], { duration: 300 });
  };

  const grab = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    // A second finger on the same piece would count it twice.
    if (act !== 'broken' || e.button > 0 || 'held' in el.dataset) return;
    const from = where(el);
    const { home, targets } = layout(i);
    const own = pieces[i]!.home;
    let near: (typeof targets)[number] | null = null;
    const mark = (next: typeof near) => {
      if (next === near) return;
      if (near) delete outlines.current[near.s]!.dataset.near;
      if (next) outlines.current[next.s]!.dataset.near = next.s === own ? 'fits' : 'no';
      near = next;
    };
    el.dataset.held = '';
    if (loose[i]) {
      audio.sfx('grab');
      for (const a of el.getAnimations()) a.cancel();
      el.style.transform = css3(from.x, from.y, from.turn * 0.6);
    }
    startDrag(e, {
      onMove({ dx, dy }) {
        if (!loose[i] || Math.hypot(dx, dy) < 3) return;
        const [x, y] = [from.x + dx, from.y + dy];
        const at = nearest(home.x + x, home.y + y, targets, reach);
        mark(at);
        // The closer it gets, the harder its outline pulls and the straighter it hangs.
        const pull = at?.s === own ? (1 - Math.hypot(x, y) / reach) * 0.85 : 0;
        el.style.transform = css3(x * (1 - pull), y * (1 - pull), from.turn * 0.6 * (1 - pull));
      },
      onEnd({ x: px, y: py, dx, dy }, cancelled) {
        delete el.dataset.held;
        const hit = near;
        mark(null);
        if (!cancelled && Math.hypot(dx, dy) < 6) {
          if (loose[i]) void springTo(el, css3(from.x, from.y, from.turn), { ms: 160 });
          return tap(i, px, py);
        }
        if (!loose[i]) return;
        if (cancelled) return void springTo(el, css3(from.x, from.y, from.turn));
        if (hit?.s === own) return land(i, el);
        if (hit) return refuse(i, el, hit.s, from);
        audio.sfx('drop');
        // It stays where it is put, as long as it can still be reached.
        const { x, y } = within(i, from.x + dx, from.y + dy);
        void springTo(el, css3(x, y, from.turn), { ms: 160 });
      },
    });
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    if (act !== 'broken' || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.currentTarget;
    if (e.key === 'Enter' || e.key === ' ') {
      const b = el.getBoundingClientRect();
      e.preventDefault();
      e.stopPropagation();
      return tap(i, b.left + b.width / 2, b.top + b.height / 2);
    }
    const step = ARROWS[e.key];
    if (!step || !loose[i]) return;
    e.preventDefault();
    e.stopPropagation();
    const from = where(el);
    const [x, y] = [from.x + step[0] * 22, from.y + step[1] * 22];
    if (Math.hypot(x, y) <= reach) return land(i, el);
    audio.sfx('slide', { gain: 0.35 });
    void springTo(el, css3(x, y, from.turn), { ms: 90, easing: 'ease-out' });
  };

  // It is an app again: a cursor comes in, presses the button, and things happen.
  useEffect(() => {
    if (act === 'broken') return;
    const hero = els.current[spec.hero]!;
    if (act === 'alive') {
      const up = setTimeout(() => {
        delete hero.dataset.pressed;
        audio.sfx('toast');
      }, 120);
      return () => clearTimeout(up);
    }
    const box = screen.current!.getBoundingClientRect();
    const b = hero.getBoundingClientRect();
    let gone = false;
    void springTo(cursor.current!, `translate(${b.left - box.left + b.width * 0.6}px,${b.top - box.top + b.height * 0.5}px)`, { ms: 330, easing: 'cubic-bezier(.4,0,.2,1)' }).then(() => {
      if (gone) return;
      hero.dataset.pressed = '';
      audio.sfx('press');
      fx.burst(b.left + b.width * 0.6, b.top + b.height * 0.4, { count: 10, speed: 170 });
      setAct('alive');
    });
    return () => void (gone = true);
  }, [act, spec.hero]);

  /** Small pieces lie on big ones, so nothing is ever lost underneath. */
  const size = (i: number) => slots[pieces[i]!.home]!.w * slots[pieces[i]!.home]!.h;
  return (
    <div className={css.root} data-act={act}>
      <div className={css.device}>
        <div ref={screen} className={css.screen}>
          {slots.map((box, s) => {
            const open = pieces.some((p, i) => p.home === s && loose[i]);
            return <div key={s} ref={(el) => void (outlines.current[s] = el)} className={css.outline} data-slot={s} data-open={open || undefined} style={place(box)} />;
          })}
          {pieces.map((p, i) => {
            const coat = coats[i]!;
            const paint = paintOf(i);
            const wrong = coat !== null && paint !== p.paint;
            const busy = loose[i] || wrong;
            const slot = slots[p.home]!;
            // The sample hangs on the side where it covers least.
            const side = slot.w > 11 ? 'middle' : slot.x + slot.w + (p.slip?.dx ?? 0) > 10.5 ? 'left' : 'right';
            return (
              <div
                key={i}
                ref={(el) => void (els.current[i] = el)}
                role={busy ? 'button' : undefined}
                // Stays focusable once it is done, so the keyboard does not lose its place.
                tabIndex={busy ? 0 : -1}
                className={css.piece}
                data-piece={i}
                data-loose={loose[i] || undefined}
                data-wrong={wrong || undefined}
                aria-label={busy ? [titled(p), loose[i] && 'out of place, arrow keys move it', wrong && `painted ${PAINTS[paint!]}, should be ${PAINTS[p.paint!]}, press to repaint`].filter(Boolean).join(', ') : undefined}
                style={{
                  ...place(slot), zIndex: loose[i] ? 3 + pieces.filter((_, k) => size(k) > size(i)).length : wrong ? 2 : 1, '--y': slot.y,
                  ...(p.slip && todo.left.some((j) => j.piece === i && j.what === 'slip') && start(p.slip)),
                } as React.CSSProperties}
                onPointerDown={(e) => grab(e, i)}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                <span className={`${css.body} ${css[p.kind]}`} data-paint={paint === null ? undefined : PAINTS[paint]} data-hero={i === spec.hero || undefined}>
                  {coat !== null && coat > 0 && <i key={coat} className={css.wet} data-paint={PAINTS[paintOf(i, coat - 1)!]} />}
                  {FACES[p.kind](p.label, spec.count * (i + 2) + i)}
                  <i className={css.rust} style={{ '--c': RUST[i % 3] } as React.CSSProperties} />
                </span>
                {coat !== null && (
                  <span className={css.chip} data-side={side} data-ok={!wrong || undefined}>
                    <i data-paint={PAINTS[p.paint!]}>{!wrong && <Icon name="check" size={16} />}</i>
                    {PAINTS[p.paint!]}
                  </span>
                )}
              </div>
            );
          })}
          <p className={css.toast} aria-hidden={act !== 'alive'}>
            <Icon name="check" size={16} />
            {TOASTS[spec.count % TOASTS.length]}
          </p>
          <svg ref={cursor} className={css.cursor} viewBox="0 0 12 17" shapeRendering="crispEdges" aria-hidden>
            <path fill="#0a0d16" d="M0 0h1v1h-1zM0 1h2v1h-2zM0 2h1v1h-1zM2 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM0 4h1v1h-1zM4 4h1v1h-1zM0 5h1v1h-1zM5 5h1v1h-1zM0 6h1v1h-1zM6 6h1v1h-1zM0 7h1v1h-1zM7 7h1v1h-1zM0 8h1v1h-1zM8 8h1v1h-1zM0 9h1v1h-1zM9 9h1v1h-1zM0 10h1v1h-1zM10 10h1v1h-1zM0 11h1v1h-1zM7 11h5v1h-5zM0 12h1v1h-1zM4 12h1v1h-1zM7 12h1v1h-1zM0 13h1v1h-1zM3 13h2v1h-2zM7 13h1v1h-1zM0 14h1v1h-1zM2 14h1v1h-1zM5 14h1v1h-1zM8 14h1v1h-1zM0 15h2v1h-2zM5 15h1v1h-1zM8 15h1v1h-1zM6 16h2v1h-2z" />
            <path fill="#fff" d="M1 2h1v1h-1zM1 3h2v1h-2zM1 4h3v1h-3zM1 5h4v1h-4zM1 6h5v1h-5zM1 7h6v1h-6zM1 8h7v1h-7zM1 9h8v1h-8zM1 10h9v1h-9zM1 11h6v1h-6zM1 12h3v1h-3zM5 12h2v1h-2zM1 13h2v1h-2zM5 13h2v1h-2zM1 14h1v1h-1zM6 14h2v1h-2zM6 15h2v1h-2z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
const place = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): React.CSSProperties => ({
  left: `${(x / GRID.cols) * 100}%`, top: `${(y / GRID.rows) * 100}%`, width: `${(w / GRID.cols) * 100}%`, height: `${(h / GRID.rows) * 100}%`,
});
const start = ({ dx, dy, turn }: NonNullable<UiPiece['slip']>): React.CSSProperties => ({ transform: `translate(calc(${dx} * var(--cw)),calc(${dy} * var(--ch))) rotate(${turn}deg)` });
