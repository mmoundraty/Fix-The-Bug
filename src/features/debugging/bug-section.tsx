'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { AskForReview, AtWork } from '@/features/agents/at-work';
import { CodeLines } from '@/features/debugging/code-lines';
import { minigameFor } from '@/features/minigames';
import { GameTitle } from '@/features/minigames/corruption';
import { OUTRO_MS } from '@/features/minigames/types';
import { BUGS } from '@/game/config/bugs';
import { specFor } from '@/game/engine/project';
import type { CodeBlock } from '@/game/puzzles/types';
import type { Bug, Contract } from '@/game/types';
import { audio, ladder } from '@/lib/audio';
import { prefersReducedMotion } from '@/lib/motion';
import { bugKey, closeBug, comboNow, isFixed, openBugAt, repairBug, send, setPartial, useGame } from '@/stores/game';
import { IN_PLACE } from './bench';
import css from './editor.module.css';
import { advance, remaining } from './flow';

const HOLD_MS = { corruption: 420, syntax: 520 } as Record<string, number>;

export function BugSection({ contract, bug, code, first, compact }: { contract: Contract; bug: Bug; code: CodeBlock; first: number; compact: boolean }) {
  const key = bugKey(contract, bug);
  const fixed = useGame((s) => isFixed(s, contract, bug));
  const open = useGame((s) => s.openBug === bug.index && s.contractId === contract.id);
  const equipment = useGame((s) => s.snap.equipment);
  const job = useGame((s) => s.snap.jobs.find((j) => j.bugId === bug.id && (j.status === 'active' || j.status === 'review')));
  const agent = useGame((s) => job && s.snap.agents.find((a) => a.id === job.agentId));
  /** Keeps the minigame on screen for a moment after the last piece, to show it working, under the heading it had. */
  const [outro, setOutro] = useState<'introduced' | 'known' | null>(null);
  const [wasFixed] = useState(fixed);
  /** How often the server refused the answer. The damage is back then, so the work starts over. */
  const [refused, setRefused] = useState(0);
  const known = useGame((s) => s.snap.mastery[bug.type].fixed);
  const unknown = useGame((s) => known === 0 && !s.snap.tutorial.seen.includes(bug.type));
  const fresh = outro ? outro === 'introduced' : unknown;
  const section = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { type, difficulty, seed } = bug;
  const { key: product, kind } = contract;
  const spec = useMemo(() => specFor({ key: product, kind }, { type, difficulty, seed }), [product, kind, type, difficulty, seed]);
  const Game = minigameFor(type);
  const def = BUGS[type];
  const inPlace = IN_PLACE.has(type);
  const playing = !fixed || outro !== null;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const el = section.current;
    const view = el?.closest('[data-editor]');
    if (!open || !el || !view) return;
    let settled: ReturnType<typeof setTimeout>;
    const look = () => {
      const box = view.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // Stay put if everything is in view already.
      if (r.top >= box.top + 8 && r.bottom <= box.bottom - 24) return;
      el.scrollIntoView({ block: r.height > box.height * 0.8 ? 'start' : 'center', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    };
    // The bench unfolds and its game may still be loading, so wait until the height holds still.
    const watch = new ResizeObserver(() => {
      clearTimeout(settled);
      settled = setTimeout(look, 50);
    });
    watch.observe(el);
    // From then on the view belongs to the player.
    const done = setTimeout(() => watch.disconnect(), 1800);
    return () => {
      watch.disconnect();
      clearTimeout(settled);
      clearTimeout(done);
    };
  }, [open]);

  const onSolve = (solution: unknown) => {
    const { fileIndex, index } = bug;
    const lastInFile = remaining(contract).filter((b) => b.fileIndex === fileIndex).length <= 1;
    audio.sfx(lastInFile ? 'file_clean' : 'part_clean', { pitch: lastInFile ? 0 : ladder(Math.min(9, comboNow(useGame.getState()))) });
    setOutro(fresh ? 'introduced' : 'known');
    void repairBug(contract, bug, solution).then((ok) => ok || setRefused((n) => n + 1));
    if (fresh) void send({ type: 'tutorial', seen: type }, { quiet: true });
    timer.current = setTimeout(() => {
      setOutro(null);
      advance(contract.seed, { fileIndex, index });
    }, kind === 'tutorial' && type === 'corruption' ? 1300 : (HOLD_MS[type] ?? OUTRO_MS));
  };
  const game = (
    // eslint-disable-next-line react-hooks/static-components -- a lookup in a fixed table, not a new component
    <Game key={refused} spec={spec} equipment={equipment} compact={compact} onProgress={(v) => setPartial(key, v)} onSolve={onSolve} title={kind === 'tutorial'} />
  );
  const state = fixed ? 'fixed' : open ? 'open' : 'dirty';
  const take = () => !fixed && !open && openBugAt(contract, bug);

  return (
    <section
      ref={section}
      className={css.bug}
      data-bug={key}
      data-type={type}
      data-state={state}
      style={{ '--tint': def.color } as React.CSSProperties}
      // In hand at once, before the puzzle itself hears of the press. A finger may only be scrolling past, though, so
      // there it takes a whole tap, except on dirt, where scrubbing starts right away. Keys arrive as clicks, too.
      onPointerDownCapture={(e) => (type === 'corruption' || e.pointerType !== 'touch') && !(e.target as Element).closest('[data-ask]') && take()}
      onClick={take}
    >
      <button
        type="button"
        className={css.marker}
        disabled={fixed}
        aria-label={fixed ? `${def.name}, repaired` : `${def.name} on line ${first}. ${def.hint}`}
      >
        <Icon name={fixed ? 'check' : `bug_${type}`} size={16} />
      </button>
      {type === 'corruption' && playing ? (
        <div className={css.lines} onKeyDownCapture={(e) => e.key.startsWith('Arrow') && take()}>{game}</div>
      ) : type === 'syntax' && playing && (open || outro) ? (
        game
      ) : (
        // The bench takes the place of the broken code. What unfolds afterwards is clean.
        <div className={css.fold} data-folded={(!inPlace && (open || outro) && playing) || undefined}>
          <div className={`relative ${css.lines}`} data-dull={fixed || type === 'corruption' ? undefined : ''}>
            <CodeLines lines={fixed ? code.after : code.before} first={first} />
            {type === 'corruption' && kind === 'tutorial' && <GameTitle />}
          </div>
        </div>
      )}
      {!inPlace && (
        <div className={css.bench} data-open={(open || outro !== null) && playing}>
          <div>
            {(open || outro) && playing && (
              // Enter belongs to the part in focus. Without this it would also be the shortcut to the next bug.
              <div className={css.frame} onKeyDown={(e) => e.key === 'Enter' && e.stopPropagation()}>
                {fresh ? (
                  <header className={css.intro}>
                    <Icon name={`bug_${type}`} size={48} />
                    <div>
                      <small>A new kind of bug</small>
                      <strong>{def.name}</strong>
                      <p>{def.symptom} {def.hint}</p>
                    </div>
                  </header>
                ) : (
                  <header className={css.head}>
                    <Icon name={`bug_${type}`} size={20} className="text-(--tint)" />
                    <strong>{def.name}</strong>
                    {/* Old hands do not need to be told. */}
                    <span className="min-w-0 flex-1">{known < 5 && def.hint}</span>
                    <button type="button" className="keycap keycap-dark keycap-sm" onClick={closeBug}>esc</button>
                  </header>
                )}
                <Suspense fallback={<div style={{ height: 300 }} />}>{game}</Suspense>
              </div>
            )}
          </div>
        </div>
      )}
      {agent && job && !fixed && !open && (job.status === 'active' ? <AtWork agent={agent} job={job} lines={code.before.length} /> : <AskForReview agent={agent} />)}
      {fixed && !wasFixed && <span className={css.shine} data-by={bug.fixedBy && bug.fixedBy !== 'player' ? 'agent' : 'player'} />}
    </section>
  );
}
