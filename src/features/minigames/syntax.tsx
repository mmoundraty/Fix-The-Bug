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
  const slots = useRef<(HTMLElement | null)[]>([]);
  const keys = useRef<(HTMLElement | null)[]>([]);
  const busy = useRef(false);
  const reach = EFFECTS.syntaxSnap[equipment.keyboard]! * EFFECTS.magnet[equipment.mouse]!;
  const open = gaps.flatMap((g, k) => (filled[k] === null ? [{ ...g, k }] : []));
  const sound = () => audio.sfx('type', { variant: equipment.keyboard });

  const land = (k: number, i: number, el: HTMLElement) => {
    busy.current = true;
    const home = center(el);
    const now = new DOMMatrix(getComputedStyle(el).transform);
    const goal = center(slots.current[k]!);
    audio.sfx('snap');
    void springTo(el, `translate(${now.e + goal.x - home.x}px,${now.f + goal.y - home.y}px) scale(0.45)`, { ms: 130, easing: 'cubic-bezier(.3,0,.4,1)' }).then(() => {
      busy.current = false;
      fx.burst(goal.x, goal.y, { count: 12, speed: 150, size: 4 });
      const next = filled.map((v, at) => (at === k ? i : v));
      setFilled(next);
      const done = next.filter((v) => v !== null).length;
      onProgress(done / gaps.length);
      if (done === gaps.length) onSolve(next.map((at) => tray[at!]!));
    });
  };
  const refuse = (el: HTMLElement, slot?: HTMLElement | null) => {
    audio.sfx('reject');
    slot?.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], { duration: 220 });
    void springTo(el, 'translate(0,0)', { ms: 240 });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, i: number) => {
    if (busy.current) return;
    const el = e.currentTarget;
    for (const a of el.getAnimations()) a.cancel();
    el.style.transform = '';
    const home = center(el);
    const targets = open.map((g) => ({ ...center(slots.current[g.k]!), k: g.k, char: g.char }));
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
      onEnd({ dx, dy }, cancelled) {
        delete el.dataset.held;
        const hit = cancelled ? null : nearest(home.x + dx, home.y + dy, targets, reach);
        mark(null);
        if (hit && hit.char === tray[i]) return land(hit.k, i, el);
        if (hit) return refuse(el, slots.current[hit.k]);
        audio.sfx('drop');
        void springTo(el, 'translate(0,0)', { ms: 200 });
        // A plain click shows where it wants to go.
        if (Math.hypot(dx, dy) < 6) for (const t of targets) slots.current[t.k]?.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 260 });
      },
    });
  };

  const place = (char: string) => {
    if (busy.current) return;
    const i = tray.findIndex((c, at) => c === char && !filled.includes(at));
    const el = keys.current[i];
    if (!el) return;
    sound();
    const gap = open.find((g) => g.char === char);
    if (gap) land(gap.k, i, el);
    else refuse(el);
  };
  const typed = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key.length !== 1 || (e.target as Element).closest?.('input,textarea,[role=dialog]')) return;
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
    <div>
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
                      onClick={() => at === null && equipment.keyboard >= 3 && place(gap.char)}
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
            data-lit={equipment.keyboard >= 2 && open.some((g) => g.char === char) ? '' : undefined}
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
