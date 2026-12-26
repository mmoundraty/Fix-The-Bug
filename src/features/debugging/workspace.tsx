'use client';
import { useEffect } from 'react';
import { Combo } from '@/components/hud';
import { preloadMinigames } from '@/features/minigames';
import type { Contract } from '@/game/types';
import { useBeat } from '@/lib/beat';
import { useGame } from '@/stores/game';
import { Critters } from './critters';
import { Editor } from './editor';
import { startWork } from './flow';
import { ProjectPane } from './project-pane';
import { StatusPane } from './status-pane';
import { TestRail } from './test-rail';
import css from './workspace.module.css';

/** Where the player spends most of the game: a broken project, their tools, and the client's app slowly coming back to life. */
export function Workspace({ contract, onDeliver }: { contract: Contract; onDeliver: () => void }) {
  const room = useBeat<HTMLElement>();
  /** Nothing repaired yet: only the dirt and the hand holding the eraser. The rest of the screen earns its place. */
  const bare = useGame((s) => s.snap.player.stats.handFixes === 0 && Object.keys(s.pending).length === 0 && !s.snap.tutorial.done);
  useEffect(() => {
    preloadMinigames(contract.bugs.map((b) => b.type));
  }, [contract.bugs]);
  useEffect(() => {
    const t = setTimeout(startWork, 260);
    return () => clearTimeout(t);
  }, [contract.seed]);
  return (
    <main ref={room} className={css.workspace} data-bare={bare || undefined} data-first={contract.kind === 'tutorial' || undefined}>
      <ProjectPane contract={contract} />
      <div className={css.center}>
        <Editor contract={contract} />
        <Critters key={contract.id} contract={contract} />
        <Combo />
      </div>
      <StatusPane contract={contract} />
      <div className={css.rail}><TestRail key={contract.seed} contract={contract} onDeliver={onDeliver} /></div>
    </main>
  );
}
