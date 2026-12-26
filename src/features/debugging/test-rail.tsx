'use client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { BUGS } from '@/game/config/bugs';
import { EFFECTS } from '@/game/config/equipment';
import type { Contract } from '@/game/types';
import { audio, ladder } from '@/lib/audio';
import { meantForOthers } from '@/lib/keys';
import { isFixed, onEvents, send, useGame } from '@/stores/game';
import { goToBug, nextBug, remaining } from './flow';
import css from './rail.module.css';
import { ToolTray } from './tool-tray';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Lamp = 'off' | 'pass' | 'fail';

/** One light per bug. Running the tests walks along them; every pass is a note higher than the last. */
export function TestRail({ contract, onDeliver }: { contract: Contract; onDeliver: () => void }) {
  const pending = useGame((s) => s.pending);
  const suite = useGame((s) => s.snap.equipment.test_suite);
  const [lamps, setLamps] = useState<Record<string, Lamp>>({});
  const [at, setAt] = useState<number | null>(null);
  const running = useRef(false);
  const bugs = contract.bugs;
  const known = bugs.filter((b) => !b.regression).length;
  /** Tests that will fail for reasons nobody has found yet. */
  const unknown = Math.max(0, contract.bugCount - known);
  const total = bugs.length + unknown;
  const left = bugs.filter((b) => !isFixed({ pending }, contract, b)).length;
  const green = contract.green && left === 0;

  const run = async () => {
    if (running.current) return;
    running.current = true;
    const step = Math.max(38, Math.min(150, 1500 / total)) / EFFECTS.testSpeed[suite]!;
    audio.sfx('compile');
    setLamps({});
    const answer = send({ type: 'run_tests', contractId: contract.id });
    await sleep(260);
    const seen = useGame.getState();
    for (let i = 0; i < total; i++) {
      setAt(i);
      const bug = bugs[i];
      // The last light, and those nobody can explain, wait for the real result.
      if (!bug || i === total - 1) await answer;
      const pass = Boolean(bug) && isFixed(seen, contract, bug!);
      const lamp: Lamp = pass ? 'pass' : 'fail';
      setLamps((l) => ({ ...l, [bug?.index ?? `x${i}`]: lamp }));
      audio.sfx(pass ? 'test_pass' : 'test_fail', pass ? { pitch: ladder(Math.round((i / Math.max(1, total - 1)) * 9)) } : undefined);
      await sleep(step);
    }
    setAt(null);
    running.current = false;
    if ((await answer)?.snapshot.contracts.find((c) => c.id === contract.id)?.green) audio.sfx('all_green');
    else {
      const next = nextBug(useGame.getState().snap.contracts.find((c) => c.id === contract.id) ?? contract, { fileIndex: useGame.getState().fileIndex, index: -1 });
      if (next && useGame.getState().openBug === null) setTimeout(() => goToBug(contract, next), 500);
    }
  };
  const primary = () => {
    if (green) return onDeliver();
    if (left === 0) return void run();
    const next = nextBug(contract, { fileIndex: useGame.getState().fileIndex, index: useGame.getState().openBug ?? -1 }, true);
    if (next) goToBug(contract, next);
  };
  const press = useEffectEvent(primary);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || (e.target as Element).closest?.('button,a') || meantForOthers(e)) return;
      e.preventDefault();
      press();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // Watch mode: tests start by themselves once nothing known is left.
  const watch = useEffectEvent(() => void run());
  const ready = left === 0 && !green;
  useEffect(() => {
    if (!ready || suite < 2) return;
    const t = setTimeout(watch, 900);
    return () => clearTimeout(t);
  }, [ready, suite]);
  // An agent ran them: show the result, without the ceremony.
  useEffect(
    () =>
      onEvents((events) => {
        const e = events.find((x) => x.type === 'tests' && x.contractId === contract.id && x.by !== 'player');
        if (e?.type !== 'tests' || running.current) return;
        setLamps(Object.fromEntries(remaining(contract).map((b) => [b.index, 'fail' as const])));
      }),
    [contract],
  );

  return (
    <footer className={css.rail} data-green={green || undefined}>
      <div className={css.lamps} role="img" aria-label={`${bugs.length - left} of ${total} tests ready to pass`} data-many={total > 24 || undefined}>
        {Array.from({ length: total }, (_, i) => {
          const bug = bugs[i];
          const fixed = bug ? isFixed({ pending }, contract, bug) : false;
          const lamp = green ? 'pass' : (lamps[bug?.index ?? `x${i}`] ?? 'off');
          return (
            <i
              key={bug?.index ?? `x${i}`}
              className={css.lamp}
              data-state={lamp === 'pass' ? 'pass' : lamp === 'fail' && !fixed ? 'fail' : fixed ? 'ready' : bug ? 'broken' : 'unknown'}
              data-at={at === i || undefined}
              title={bug ? `${BUGS[bug.type].name}: ${fixed ? 'repaired' : 'broken'}` : 'Something here still fails'}
            />
          );
        })}
      </div>
      <ToolTray contract={contract} />
      <p className={css.status}>
        {green ? 'All tests pass' : at !== null ? 'Running tests' : left > 0 ? `${left} ${left === 1 ? 'bug' : 'bugs'} left` : 'Ready to test'}
      </p>
      <button
        type="button"
        className={`keycap keycap-lg ${green || left === 0 ? 'keycap-fix' : 'keycap-dark'} ${css.action}`}
        data-target={green ? 'deliver' : left === 0 ? 'run-tests' : 'next-bug'}
        data-ready={(left === 0 && at === null) || undefined}
        disabled={at !== null}
        onClick={primary}
      >
        <Icon name={green ? 'briefcase' : left === 0 ? 'play' : 'arrow_right'} size={24} />
        {green ? 'Deliver' : left === 0 ? 'Run tests' : 'Next bug'}
      </button>
    </footer>
  );
}
