'use client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { TokenSpan } from '@/features/debugging/code-lines';
import css from '@/features/debugging/editor.module.css';
import { tokenize } from '@/game/code/tokenize';
import { EFFECTS } from '@/game/config/equipment';
import type { SyntaxSolution, SyntaxSpec } from '@/game/puzzles/syntax';
import { audio } from '@/lib/audio';
import { nearest, springTo, startDrag } from '@/lib/drag';
import { fx } from '@/lib/fx';
import { meantForOthers } from '@/lib/keys';
import { nudge } from '@/lib/motion';
import type { MinigameProps } from './types';

const NAMES: Record<string, string> = {
  '(': 'opening parenthesis', ')': 'closing parenthesis', '{': 'opening brace', '}': 'closing brace',
  '[': 'opening bracket', ']': 'closing bracket', ';': 'semicolon', "'": 'quote', ':': 'colon', ',': 'comma', '.': 'dot', '=': 'equals',
};
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** A character has fallen out of the code. Drag its keycap into the gap, or press that key on a real keyboard. */
export function SyntaxGame({ spec, equipment, onProgress, onSolve }: MinigameProps<SyntaxSpec, SyntaxSolution>) {
  const { gaps, tray, lines } = spec;
  /** Which keycap sits in each gap, by tray index. */
  const [filled, setFilled] = useState<(number | null)[]>(() => {
    const free = tray.map((char, i) => ({ char, i }));
    const ready = Math.min(EFFECTS.assist[equipment.refactor_tool]!, gaps.length - 1);
    return gaps.map((g, k) => (k < ready ? free.splice(free.findIndex((f) => f.char === g.char), 1)[0]!.i : null));
  });
  const root = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLElement | null)[]>([]);
  const keys = useRef<(HTMLElement | null)[]>([]);
  /** Counts keycaps still on their way, unlike `filled`. Hands go by this, so nobody waits for one to land. */
  const taken = useRef(filled);
  const flying = useRef(0);
  const reach = EFFECTS.syntaxSnap[equipment.keyboard]! * EFFECTS.magnet[equipment.mouse]!;
  const free = () => gaps.flatMap((g, k) => (taken.current[k] === null ? [{ ...g, k }] : []));
  const sound = () => audio.sfx('type', { variant: equipment.keyboard });

  const land = (k: number, i: number, el: HTMLElement) => {
    // Typed in while the mouse was still carrying it there.
    if (taken.current[k] !== null || taken.current.includes(i)) return void springTo(el, 'translate(0,0)', { ms: 200 });
    taken.current = taken.current.with(k, i);
    flying.current++;
    const home = center(el);
    const now = new DOMMatrix(getComputedStyle(el).transform);
    const goal = center(slots.current[k]!);
    audio.sfx('snap');
    void springTo(el, `translate(${now.e + goal.x - home.x}px,${now.f + goal.y - home.y}px) scale(0.45)`, { ms: 130, easing: 'cubic-bezier(.3,0,.4,1)' }).then(() => {
      flying.current--;
      fx.burst(goal.x, goal.y, { count: 12, speed: 150, size: 4 });
      setFilled((now) => now.with(k, i));
      const done = gaps.length - free().length - flying.current;
      onProgress(done / gaps.length);
      if (done === gaps.length) onSolve(taken.current.map((at) => tray[at!]!));
    });
  };
  const refuse = (el: HTMLElement, slot?: HTMLElement | null) => {
    audio.sfx('reject');
    nudge(slot, [{ translate: '0' }, { translate: '-5px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], { duration: 220 });
    void springTo(el, 'translate(0,0)', { ms: 240 });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, i: number) => {
    if (e.button > 0 || taken.current.includes(i)) return;
    const el = e.currentTarget;
    for (const a of el.getAnimations()) a.cancel();
    el.style.transform = '';
    const home = center(el);
    const targets = free().map((g) => ({ ...center(slots.current[g.k]!), k: g.k, char: g.char }));
    let near: (typeof targets)[number] | null = null;
    el.dataset.held = '';
    audio.sfx('grab');
    const mark = (next: typeof near) => {
      if (next === near) return;
      if (near) delete slots.current[near.k]?.dataset.near;
      if (next) slots.current[next.k]!.dataset.near = '';
      near = next;
    };
    startDrag(e, {
      onMove({ dx, dy }) {
        const x = home.x + dx;
        const y = home.y + dy;
        mark(nearest(x, y, targets, reach));
        // The closer it gets, the harder the gap pulls.
        const pull = near ? (1 - Math.hypot(near.x - x, near.y - y) / reach) * 0.8 : 0;
        el.style.transform = `translate(${dx + (near ? (near.x - x) * pull : 0)}px,${dy + (near ? (near.y - y) * pull : 0)}px) scale(${1.1 - pull * 0.35})`;
      },
      onEnd({ dx, dy, tap }, cancelled) {
        delete el.dataset.held;
        // Strong magnets reach the tray. A tap then means the gap that wants this one, not the nearest.
        const hit = cancelled ? null : nearest(home.x + dx, home.y + dy, tap ? targets.filter((t) => t.char === tray[i]) : targets, reach);
        mark(null);
        if (hit && hit.char === tray[i]) return land(hit.k, i, el);
        if (hit) return refuse(el, slots.current[hit.k]);
        audio.sfx('drop');
        void springTo(el, 'translate(0,0)', { ms: 200 });
        // A plain click shows where it wants to go.
        if (tap) for (const t of targets) nudge(slots.current[t.k], [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 260 });
      },
    });
  };

  /** Puts a character into the first gap that wants it, or into the one that was asked for. */
  const place = (char: string, into = free().find((g) => g.char === char)?.k) => {
    const i = tray.findIndex((c, at) => c === char && !taken.current.includes(at));
    const el = keys.current[i];
    if (!el) return;
    sound();
    if (into === undefined) refuse(el);
    else land(into, i, el);
  };
  const typed = useEffectEvent((e: KeyboardEvent) => {
    // Not `altKey`: on many Macs the Option key is part of writing a bracket.
    if (e.ctrlKey || e.metaKey || e.repeat || e.key.length !== 1 || meantForOthers(e, root.current)) return;
    if (tray.includes(e.key)) {
      e.preventDefault();
      place(e.key);
    }
  });
  useEffect(() => {
    window.addEventListener('keydown', typed);
    return () => window.removeEventListener('keydown', typed);
  }, []);

  return (
    <div ref={root}>
      <div className={css.lines}>
        {lines.map((text, l) => {
          const k = gaps.findIndex((g) => g.line === l);
          const gap = gaps[k];
          const at = k >= 0 ? filled[k]! : null;
          return (
            <div key={l} className={css.line} style={{ '--i': l } as React.CSSProperties}>
              {tokenize(text).map((t) => {
                const inside = gap && gap.col >= t.col && gap.col < t.col + t.text.length;
                if (!inside) return <TokenSpan key={t.col} token={t} />;
                const cut = gap.col - t.col;
                return (
                  <span key={t.col} className={css[t.kind]}>
                    {t.text.slice(0, cut)}
                    <span
                      ref={(el) => void (slots.current[k] = el)}
                      className={css.slot}
                      data-target={at === null ? 'syntax-slot' : undefined}
                      data-char={gap.char}
                      data-open={at === null ? '' : undefined}
                      data-landed={at !== null ? '' : undefined}
                      onClick={() => at === null && equipment.keyboard >= 3 && place(gap.char, k)}
                    >
                      {at === null ? '' : tray[at]}
                    </span>
                    {t.text.slice(cut + 1)}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className={css.tray}>
        {tray.map((char, i) => (
          <button
            key={i}
            ref={(el) => void (keys.current[i] = el)}
            type="button"
            className={`keycap ${css.key}`}
            aria-label={`Place ${NAMES[char] ?? char}`}
            data-key={char}
            data-used={filled.includes(i) ? '' : undefined}
            data-lit={equipment.keyboard >= 2 && gaps.some((g, k) => g.char === char && filled[k] === null) ? '' : undefined}
            onPointerDown={(e) => onPointerDown(e, i)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), place(char))}
          >
            {char}
          </button>
        ))}
      </div>
    </div>
  );
}
