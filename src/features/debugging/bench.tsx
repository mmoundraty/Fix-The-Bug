'use client';
import { Suspense } from 'react';
import { Icon } from '@/components/icons';
import { minigameFor } from '@/features/minigames';
import type { MinigameProps } from '@/features/minigames/types';
import { BUGS, type BugType } from '@/game/config/bugs';
import css from './editor.module.css';

/** Corruption and missing characters are repaired in the code itself; everything else gets a workbench. */
export const IN_PLACE: ReadonlySet<BugType> = new Set(['corruption', 'syntax']);

/** One repair on its own, outside of any file: urgent calls, and the lab. */
export function Bench({ type, solved, ...game }: MinigameProps<unknown, unknown> & { type: BugType; solved: boolean }) {
  const Game = minigameFor(type);
  const def = BUGS[type];
  // eslint-disable-next-line react-hooks/static-components -- a lookup in a fixed table, not a new component
  const play = <Suspense fallback={<div style={{ height: 300 }} />}><Game {...game} /></Suspense>;
  return (
    <div className={css.editor} data-single>
      <div className={css.code}>
        <section className={css.bug} data-lab data-state={solved ? 'fixed' : 'open'} style={{ '--tint': def.color } as React.CSSProperties}>
          {IN_PLACE.has(type) ? play : (
            <div className={css.bench} data-open="true"><div>
              <div className={css.frame}>
                <header className={css.head}><Icon name={`bug_${type}`} size={20} className="text-(--tint)" /><strong>{def.name}</strong><span className="min-w-0 flex-1">{def.hint}</span></header>
                {play}
              </div>
            </div></div>
          )}
        </section>
      </div>
    </div>
  );
}
