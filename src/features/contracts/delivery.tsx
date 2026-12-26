'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { ECONOMY } from '@/game/config/economy';
import { contractInfo } from '@/game/engine/project';
import type { Contract, GameEvent } from '@/game/types';
import { audio, ladder } from '@/lib/audio';
import { duration, money } from '@/lib/format';
import { fx } from '@/lib/fx';
import { prefersReducedMotion } from '@/lib/motion';
import css from './delivery.module.css';
import { AppPreview } from './preview';
import { LevelCard } from '@/components/level-up';

type Delivered = Extract<GameEvent, { type: 'delivered' }>;

/** The product, broken on one side of the handle and working on the other. */
function BeforeAfter({ contract }: { contract: Contract }) {
  const [split, setSplit] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  useEffect(() => {
    if (prefersReducedMotion()) return setSplit(0.5);
    const start = performance.now() + 350;
    let frame = requestAnimationFrame(function step(now) {
      if (held.current) return;
      const t = Math.min(1, Math.max(0, (now - start) / 1300));
      // Sweeps the grime away, overshoots, then rests a little left of centre.
      setSplit(1 - 0.84 * (1 - (1 - Math.min(1, t * 1.35)) ** 3) + 0.14 * Math.max(0, (t - 0.74) / 0.26));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const move = (e: React.PointerEvent) => {
    if (!held.current) return;
    const r = box.current!.getBoundingClientRect();
    setSplit(Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width)));
  };
  return (
    <div
      ref={box}
      className={css.compare}
      onPointerDown={(e) => {
        held.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={() => (held.current = false)}
      onPointerCancel={() => (held.current = false)}
    >
      <AppPreview app={contract.key} client={contract.client} health={1} seed={contract.seed} className="block w-full" />
      <div className={css.broken} style={{ clipPath: `inset(0 ${(1 - split) * 100}% 0 0)` }}>
        <AppPreview app={contract.key} client={contract.client} health={0.08} seed={contract.seed} live={false} className="block w-full" />
      </div>
      <input
        type="range" min={2} max={98} value={Math.round(split * 100)} aria-label="Compare before and after"
        className={css.range} onChange={(e) => ((held.current = true), setSplit(Number(e.target.value) / 100))}
      />
      <span className={css.handle} style={{ left: `${split * 100}%` }}><Icon name="arrow_left" size={16} /><Icon name="arrow_right" size={16} /></span>
      <span className={css.tag} style={{ left: 10, opacity: split > 0.22 ? 1 : 0 }}>Before</span>
      <span className={css.tag} style={{ right: 10, opacity: split < 0.8 ? 1 : 0 }}>After</span>
    </div>
  );
}

/** The pay-off: the finished product, then an itemised receipt, then the stamp. */
export function Delivery({ contract, result, levels, onDone }: { contract: Contract; result: Delivered | null; levels: readonly number[]; onDone: (to: 'contracts' | 'office') => void }) {
  const info = contractInfo(contract);
  const [shown, setShown] = useState(0);
  const total = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const bonus = result?.parBeaten ? ECONOMY.parBonus * (contract.modifier === 'rush' ? 2 : 1) : 0;
  const base = result ? Math.round(result.money / (1 + bonus)) : 0;
  const rows: [string, string][] = result
    ? [
        [`${contract.bugs.length} repairs`, money(result.total - result.money)],
        ['Delivery', money(base)],
        ...(bonus ? ([[`On time, +${bonus * 100}%`, money(result.money - base)]] as [string, string][]) : []),
      ]
    : [];
  const count = rows.length;

  useEffect(() => {
    audio.sfx('contract_done');
    done.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!count) return;
    const pace = prefersReducedMotion() ? 0 : 230;
    const timers = Array.from({ length: count + 2 }, (_, i) =>
      setTimeout(() => {
        setShown(i + 1);
        if (i < count) return audio.sfx('type', { variant: 0 });
        if (i > count) return;
        audio.sfx('stamp');
        const r = total.current!.getBoundingClientRect();
        fx.collect(r.right - 40, r.top + r.height / 2, document.querySelector('[data-hud="money"]'), {
          count: 14, onArrive: (n) => n < 6 && audio.sfx('coin', { pitch: ladder(n) }),
        });
      }, 850 + i * pace),
    );
    return () => timers.forEach(clearTimeout);
  }, [count]);

  return (
    <section role="dialog" aria-label={`${info.name} delivered`} className={css.delivery} onKeyDown={(e) => e.key === 'Escape' && onDone('office')}>
      <div className={css.stage}>
        <div className={css.product}>
          <BeforeAfter contract={contract} />
          <h1 className="hud">{info.name} works again</h1>
        </div>
        <div className={css.receipt}>
          <h2>{info.client}</h2>
          <dl>
            {rows.map(([label, value], i) => (
              <div key={label} data-on={shown > i || undefined}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <div ref={total} className={css.total} data-on={shown > count || undefined}>
            <span>Total</span>
            <b>{money(result?.total ?? 0)}</b>
            <em>Paid</em>
          </div>
          <ul className={css.extras} data-on={shown > count + 1 || undefined}>
            <li>+{result?.xp ?? 0} XP</li>
            <li>+{result?.rep ?? 0} reputation</li>
            <li>Finished in {duration((result?.seconds ?? 0) * 1000)}{result?.record ? ', your fastest yet' : ''}</li>
          </ul>
        </div>
      </div>
      {levels.length > 0 && <LevelCard levels={levels} shown={shown > count + 1} />}
      <div className={css.actions}>
        <button type="button" className="keycap keycap-dark" onClick={() => onDone('office')}>Back to the office</button>
        <button ref={done} type="button" className="keycap keycap-lg keycap-fix" data-target="next-contract" onClick={() => onDone('contracts')}>
          Next contract<Icon name="arrow_right" size={24} />
        </button>
      </div>
    </section>
  );
}
