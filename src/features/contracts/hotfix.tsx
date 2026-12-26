'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OUTRO_MS } from '@/features/minigames/types';
import { Bench } from '@/features/debugging/bench';
import { BUGS } from '@/game/config/bugs';
import { CONTRACTS } from '@/game/config/contracts';
import { ECONOMY } from '@/game/config/economy';
import { specFor } from '@/game/engine/project';
import type { Hotfix as Call } from '@/game/types';
import { audio } from '@/lib/audio';
import { money } from '@/lib/format';
import { COMPACT, useMedia } from '@/lib/use-media';
import { useNow } from '@/lib/use-now';
import { onEvents, send, serverNow, useGame } from '@/stores/game';
import css from './hotfix.module.css';

/** Now and then something breaks in production and only the player can fix it. Ignoring the pager costs nothing. */
export function Hotfix() {
  const call = useGame((s) => s.snap.player.hotfix);
  const [open, setOpen] = useState<Call | null>(null);
  const [ignored, setIgnored] = useState<string | null>(null);
  const now = useNow(1000);
  useEffect(() => onEvents((events) => events.some((e) => e.type === 'hotfix') && audio.sfx('hotfix')), []);
  if (open) return <Job call={open} onDone={() => setOpen(null)} />;
  if (!call || call.id === ignored || (call.takenAt === null && call.expiresAt <= now)) return null;
  const take = async () => {
    audio.sfx('press');
    // Its clock starts on the server the moment it is taken, so wait for the answer.
    if (call.takenAt === null && !(await send({ type: 'take_hotfix', id: call.id }))) return;
    setOpen(call);
  };
  return (
    <aside className={css.pager} role="status" aria-label="Hotfix request" key={call.id}>
      <div className={css.lcd}>
        <b>{CONTRACTS[call.key].name} is down</b>
        <span>{BUGS[call.type].name}</span>
        <strong>{money(call.pay)}</strong>
        {call.takenAt === null && <i style={{ animationDuration: `${ECONOMY.hotfixWindowMs}ms`, animationDelay: `${call.expiresAt - ECONOMY.hotfixWindowMs - serverNow()}ms` }} />}
      </div>
      <button type="button" className="keycap keycap-fix keycap-sm" onClick={take}>{call.takenAt === null ? 'Fix it' : 'Back to it'}</button>
      <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => setIgnored(call.id)}>Ignore</button>
    </aside>
  );
}

function Job({ call, onDone }: { call: Call; onDone: () => void }) {
  const equipment = useGame((s) => s.snap.equipment);
  const compact = useMedia(COMPACT);
  const [solved, setSolved] = useState(false);
  const el = useRef<HTMLElement>(null);
  const spec = useMemo(() => specFor({ key: call.key, kind: 'standard' }, call), [call]);
  useEffect(() => el.current?.focus(), []);
  const onSolve = (solution: unknown) => {
    setSolved(true);
    audio.sfx('part_clean');
    const paid = send({ type: 'fix_hotfix', id: call.id, solution });
    void Promise.all([paid, new Promise((r) => setTimeout(r, OUTRO_MS + 500))]).then(onDone);
  };
  return (
    <div className={css.room}>
      <section ref={el} role="dialog" aria-label={`Hotfix for ${CONTRACTS[call.key].name}`} tabIndex={-1} className={css.job} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onDone())}>
        <header>
          <h2 className="hud">{CONTRACTS[call.key].name}{solved ? ' is back up' : ' is down'}</h2>
          <strong className="hud">{money(call.pay)}</strong>
          <button type="button" className="keycap keycap-dark keycap-sm" onClick={onDone}>esc</button>
        </header>
        <Bench type={call.type} spec={spec} equipment={equipment} compact={compact} solved={solved} onProgress={() => {}} onSolve={onSolve} />
      </section>
    </div>
  );
}
