'use client';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { OUTRO_MS } from '@/features/minigames/types';
import { Bench } from '@/features/debugging/bench';
import { BUGS } from '@/game/config/bugs';
import { CONTRACTS } from '@/game/config/contracts';
import { ECONOMY } from '@/game/config/economy';
import { specFor } from '@/game/engine/project';
import type { Hotfix as Call } from '@/game/types';
import { audio } from '@/lib/audio';
import { money } from '@/lib/format';
import { meantForOthers } from '@/lib/keys';
import { sleep } from '@/lib/sleep';
import { COMPACT, useMedia } from '@/lib/use-media';
import { onEvents, send, serverNow, toast, useGame } from '@/stores/game';
import { useNow } from '@/stores/use-now';
import css from './hotfix.module.css';

/**
 * Now and then something breaks in production and only the player can fix it. Ignoring the pager costs nothing.
 * Stays mounted while something covers it, or half a repair and the word "ignore" would be forgotten.
 */
export function Hotfix({ covered }: { covered: boolean }) {
  const open = useGame((s) => s.urgent);
  const call = useGame((s) => s.snap.player.hotfix);
  const [ignored, setIgnored] = useState<string | null>(null);
  const now = useNow(1000);
  useEffect(() => onEvents((events) => events.some((e) => e.type === 'hotfix') && audio.sfx('hotfix')), []);
  if (open) return <Job call={open} covered={covered} onDone={() => useGame.setState({ urgent: null })} />;
  if (covered || !call || call.id === ignored || (call.takenAt === null && call.expiresAt <= now)) return null;
  const take = async () => {
    audio.sfx('press');
    // Its clock starts on the server the moment it is taken, so wait for the answer.
    if (call.takenAt === null && !(await send({ type: 'take_hotfix', id: call.id }))) return;
    useGame.setState({ urgent: call });
  };
  return (
    <aside className={css.pager} role="status" aria-label="Hotfix request" key={call.id}>
      <div className={css.lcd}>
        <b>{CONTRACTS[call.key].name} is down</b>
        <span>{BUGS[call.type].name}</span>
        <strong>{money(call.pay)}</strong>
        {call.takenAt === null && <Fuse endsAt={call.expiresAt} />}
      </div>
      <button type="button" className="keycap keycap-fix keycap-sm" onClick={take}>{call.takenAt === null ? 'Fix it' : 'Back to it'}</button>
      <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => setIgnored(call.id)}>Ignore</button>
    </aside>
  );
}

/** How long somebody else needs to grab it. Measured once: the animation keeps time by itself, and moving its start would make it run ahead. */
function Fuse({ endsAt }: { endsAt: number }) {
  const [delay] = useState(() => endsAt - ECONOMY.hotfixWindowMs - serverNow());
  return <i style={{ animationDuration: `${ECONOMY.hotfixWindowMs}ms`, animationDelay: `${delay}ms` }} />;
}

function Job({ call, covered, onDone }: { call: Call; covered: boolean; onDone: () => void }) {
  const equipment = useGame((s) => s.snap.equipment);
  const compact = useMedia(COMPACT);
  const [solved, setSolved] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const spec = useMemo(() => specFor({ key: call.key, kind: 'standard' }, call), [call]);
  // Listens before the page does, wherever the focus is: Escape puts down this job, not the bug behind it.
  const leave = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || meantForOthers(e, el.current)) return;
    e.stopPropagation();
    onDone();
  });
  useEffect(() => {
    if (covered) return;
    el.current?.focus();
    window.addEventListener('keydown', leave, true);
    return () => window.removeEventListener('keydown', leave, true);
  }, [covered]);
  const onSolve = (solution: unknown) => {
    setSolved(true);
    audio.sfx('part_clean');
    const before = useGame.getState().snap.player.stats.hotfixes;
    const paid = send({ type: 'fix_hotfix', id: call.id, solution }).then((r) => {
      // Clients do not wait forever. Whoever takes too long is not paid, so say so.
      if (r?.snapshot.player.stats.hotfixes === before) toast('Somebody else got that one.', 'bad');
    });
    void Promise.all([paid, sleep(OUTRO_MS + 500)]).then(onDone);
  };
  return (
    <div ref={el} role="dialog" aria-label={`Hotfix for ${CONTRACTS[call.key].name}`} tabIndex={-1} className={css.room} inert={covered} style={{ visibility: covered ? 'hidden' : undefined }}>
      <section className={css.job}>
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
