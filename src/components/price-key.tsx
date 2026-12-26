'use client';
import { useRef, useState } from 'react';
import type { Command } from '@/game/engine/schema';
import { audio } from '@/lib/audio';
import { money } from '@/lib/format';
import { fx } from '@/lib/fx';
import { send, useGame } from '@/stores/game';
import { Icon } from './icons';
import { Meter } from './meter';

/** The one way to spend money. Shows what is missing: a level, some cash, or nothing at all. */
export function PriceKey({ order, cost, level = 1, verb = 'Buy', blocked, className = '', onDone }: {
  order: () => Command;
  cost: number;
  level?: number;
  verb?: string;
  /** Why it cannot be bought right now, apart from money and level. */
  blocked?: string | null;
  className?: string;
  onDone?: () => void;
}) {
  const funds = useGame((s) => s.snap.player.money);
  const mine = useGame((s) => s.snap.player.level);
  const [busy, setBusy] = useState(false);
  const key = useRef<HTMLButtonElement>(null);
  if (mine < level) return <span className={`locked ${className}`}><Icon name="lock" size={16} />Level {level}</span>;
  if (blocked) return <span className={`locked ${className}`}>{blocked}</span>;
  const short = funds < cost;
  const buy = async () => {
    if (busy) return;
    if (short) return audio.sfx('error');
    setBusy(true);
    audio.sfx('press');
    const done = await send(order());
    setBusy(false);
    if (!done) return;
    audio.sfx('purchase');
    const r = key.current?.getBoundingClientRect();
    if (r) fx.burst(r.left + r.width / 2, r.top, { count: 16, colors: ['#ffd35e', '#fff2c4', '#52dc8f'], speed: 220, angle: -Math.PI / 2, spread: 1.4, size: 5 });
    onDone?.();
  };
  return (
    <span className={`inline-flex flex-col gap-1.5 ${className}`}>
      <button ref={key} type="button" className={`keycap keycap-sm ${short ? 'keycap-dark' : 'keycap-fix'}`} aria-disabled={short || busy} onClick={buy}>
        {verb} <b className="font-normal">{money(cost)}</b>
      </button>
      {short && <Meter value={funds / cost} label="Saved so far" color="var(--color-coin)" />}
    </span>
  );
}
