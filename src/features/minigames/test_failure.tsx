'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import { type Check, type TestFailureSolution, type TestFailureSpec, passes, reading } from '@/game/puzzles/test_failure';
import { audio, ladder } from '@/lib/audio';
import { fx } from '@/lib/fx';
import { prefersReducedMotion } from '@/lib/motion';
import { Dial } from './test_failure-dial';
import css from './test_failure.module.css';
import type { MinigameProps } from './types';

/** One colour per number, the same on its dial and in every check that looks at it. */
const HUES = ['#7cc6ff', '#ffc875', '#f3a9cb', '#b8a0ff'];
const SIGNS = { '+': '+', '-': '−', '*': '×' };
/** The last check has to hold this long, so that racing past the answer does not count. */
const DWELL = 110;

// The meter: needles turn around a point below the visible face.
const FACE = '0 0 120 56';
const PIVOT = [60, 74] as const;
const GREEN = 7;
const LIMIT = 40;
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(PIVOT[0] + r * Math.sin(a)).toFixed(1)} ${(PIVOT[1] - r * Math.cos(a)).toFixed(1)}`;
};
const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`;
/** Anything but the exact value is clearly outside the green zone. Far off, the needle creeps towards the end of the scale. */
const lean = (off: number) => Math.sign(off) * (GREEN + 1.5 + (LIMIT - GREEN - 1.5) * (1 - Math.exp(-Math.abs(off) / 4)));
const SCALE = [1, 2, 3, 5, 8].flatMap((n) => [lean(n), -lean(n)]).map((deg) => `M${at(deg, 57)}L${at(deg, 63)}`).join('');

/** Every check is a meter, every number a thumbwheel. Turn the numbers until all needles rest in the green. */
export function TestFailureGame({ spec, equipment, onProgress, onSolve }: MinigameProps<TestFailureSpec, TestFailureSolution>) {
  const { thing, dials, checks } = spec;
  const [fixed] = useState(() => Math.min(EFFECTS.assist[equipment.refactor_tool]!, dials.length - 1));
  const [values, setValues] = useState(() => dials.map((d, i) => (i < fixed ? d.goal : d.start)));
  const [held, setHeld] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [solved, setSolved] = useState(false);
  /** The same values, for handlers that outlive a render. */
  const live = useRef(values);
  const settled = useRef<ReturnType<typeof setTimeout>>(undefined);
  const meters = useRef<(HTMLElement | null)[]>([]);
  const magnet = EFFECTS.magnet[equipment.mouse]!;

  const angle = (c: Check, now: readonly number[]) => lean((reading(c, now) - c.want) / (c.op === '*' ? Math.min(dials[c.a]!.goal, dials[c.b]!.goal) : 1));
  const needles = useRef<{ at: number; v: number }[]>(undefined);

  // Layout effects throughout: their cleanup runs before the refs are gone, so no loop outlives the bench.
  // Needles have weight: they swing to a new value, overshoot and settle. The loop ends once they all rest.
  useLayoutEffect(() => {
    const goals = checks.map((c) => angle(c, values));
    const all = (needles.current ??= goals.map((g) => ({ at: g, v: 0 })));
    const calm = prefersReducedMotion();
    let last = performance.now();
    let frame = 0;
    const swing = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      let moving = false;
      all.forEach((n, k) => {
        const off = goals[k]! - n.at;
        n.v += (off * 420 - n.v * 19) * dt;
        n.at += n.v * dt;
        if (calm || (Math.abs(off) < 0.05 && Math.abs(n.v) < 1)) [n.at, n.v] = [goals[k]!, 0];
        else moving = true;
        meters.current[k]!.querySelector('[data-needle]')!.setAttribute('transform', `rotate(${n.at.toFixed(2)} ${PIVOT.join(' ')})`);
      });
      if (moving) frame = requestAnimationFrame(swing);
    };
    swing(last);
    return () => cancelAnimationFrame(frame);
  }, [values]); // eslint-disable-line react-hooks/exhaustive-deps -- the puzzle itself never changes

  const lamp = (k: number) => {
    const r = meters.current[k]!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.3 };
  };
  const pan = (k: number, of: number) => (of > 1 ? (k / (of - 1)) * 0.8 - 0.4 : 0);

  const turn = (i: number, to: number) => {
    const before = live.current;
    if (to === before[i]) return;
    const now = before.with(i, to);
    live.current = now;
    setValues(now);
    audio.sfx('rotate_tick', { pitch: (to - 10) * 0.4, pan: pan(i, dials.length) });
    const green = checks.filter((c) => passes(c, now)).length;
    checks.forEach((c, k) => {
      const [was, is] = [passes(c, before), passes(c, now)];
      if (is && !was) {
        const p = lamp(k);
        audio.sfx('test_pass', { pitch: ladder(green - 1), pan: pan(k, checks.length) });
        fx.burst(p.x, p.y, { count: 10, angle: -Math.PI / 2, spread: 1.5, speed: 210, size: 4 });
      }
      if (was && !is) audio.sfx('test_fail', { gain: 0.45, pan: pan(k, checks.length) });
    });
    onProgress(green / checks.length);
    clearTimeout(settled.current);
    if (green < checks.length) return;
    settled.current = setTimeout(() => {
      setSolved(true);
      setHeld(null);
      onSolve(now);
    }, DWELL);
  };
  useLayoutEffect(() => () => clearTimeout(settled.current), []);

  // Everything locks, and the meters salute one after the other.
  useLayoutEffect(() => {
    if (!solved) return;
    audio.sfx('lock');
    const timers = checks.map((_, k) => setTimeout(() => {
      const p = lamp(k);
      fx.burst(p.x, p.y, { count: 12, speed: 230, size: 4 });
      audio.sfx('test_pass', { pitch: ladder(checks.length + k), gain: 0.4, pan: pan(k, checks.length) });
    }, 140 + k * 90));
    return () => timers.forEach(clearTimeout);
  }, [solved]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once, when it is solved

  const word = (i: number) => <b style={{ color: HUES[i] }}>{dials[i]!.name}</b>;
  return (
    <div className={css.stage} data-target="test_failure" data-solved={solved ? '' : undefined} data-touched={touched ? '' : undefined}>
      <div className={css.rack} data-count={checks.length} style={{ '--count': checks.length } as React.CSSProperties}>
        {checks.map((c, k) => {
          const ok = passes(c, values);
          return (
            <div
              key={k}
              ref={(el) => void (meters.current[k] = el)}
              className={css.meter}
              data-check={k}
              data-ok={ok ? '' : undefined}
              data-held={held === null ? undefined : String(c.a === held || c.b === held)}
              style={{ '--k': k, '--r': `${[-1.6, 1.3, -1, 1.7, -1.4][k]}deg`, '--y': `${[2, -2, 3, 0, 2][k]}px`, '--flip': k % 2 ? -1 : 1 } as React.CSSProperties}
            >
              <div className={css.face}>
                <svg viewBox={FACE} aria-hidden>
                  <path className={css.scale} d={arc(-LIMIT, LIMIT, 57)} />
                  <path className={css.scale} d={SCALE} />
                  <path className={css.green} d={arc(-GREEN, GREEN, 60)} />
                  <g data-needle><path className={css.needle} d={`M60 58V13`} /></g>
                </svg>
                <span className={css.now}><b key={reading(c, values)}>{reading(c, values)}</b></span>
              </div>
              <p className={css.expr}>{word(c.a)}{c.op && <> {SIGNS[c.op]} {word(c.b)}</>}</p>
              <p className={css.want}><Icon name={ok ? 'check' : 'cross'} size={14} title={ok ? 'passes' : 'fails'} />is {c.want}</p>
            </div>
          );
        })}
      </div>
      <div className={css.code} data-tight={checks.length > 3 ? '' : undefined}>
        <p><i>const</i> {thing} = {'{'}</p>
        <div className={css.lines} style={{ '--columns': dials.length === 3 ? 3 : 2 } as React.CSSProperties}>
          {dials.map((d, i) => (
            <Dial
              key={d.name}
              name={d.name}
              hue={HUES[i]!}
              value={values[i]!}
              locked={solved || i < fixed}
              pull={(v) => (magnet - 1) * 0.7 * checks.filter((c) => passes(c, live.current.with(i, v))).length}
              onTurn={(v) => turn(i, v)}
              onHold={(on) => {
                setHeld(on ? i : null);
                setTouched(true);
              }}
            />
          ))}
        </div>
        <p>{'};'}</p>
      </div>
    </div>
  );
}
