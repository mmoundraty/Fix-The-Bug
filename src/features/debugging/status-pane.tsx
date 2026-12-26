'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { Crew } from '@/features/agents/crew';
import { AppPreview } from '@/features/contracts/preview';
import { GoalNote } from '@/features/progression/goal-note';
import { BUGS } from '@/game/config/bugs';
import { MASTERY_STARS, masteryStars } from '@/game/config/economy';
import { contractInfo } from '@/game/engine/project';
import type { Contract } from '@/game/types';
import { shownHealth, useGame } from '@/stores/game';
import css from './panes.module.css';

/** Health in whole percents, at most ten times a second: scrubbing changes it on every frame. */
function useCalmHealth(contract: Contract): number {
  const read = () => Math.floor(shownHealth(useGame.getState(), contract) * 100);
  const [health, setHealth] = useState(read);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      timer ??= setTimeout(() => {
        timer = undefined;
        setHealth(read());
      }, 100);
    };
    update();
    const stop = useGame.subscribe(update);
    return () => {
      stop();
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract]);
  return health / 100;
}

/** The client's product healing as the code does, and what the player is holding right now. */
export function StatusPane({ contract }: { contract: Contract }) {
  const health = useCalmHealth(contract);
  const openBug = useGame((s) => s.openBug);
  const mastery = useGame((s) => s.snap.mastery);
  const bug = contract.bugs.find((b) => b.index === openBug);
  const info = contractInfo(contract);
  return (
    <aside className={css.status} aria-label="Status">
      <figure className={css.monitor}>
        <AppPreview app={contract.key} client={contract.client} health={health} seed={contract.seed} className="block w-full" />
        <figcaption className={css.health}>
          <span className={css.meter} role="meter" aria-label="Code health" aria-valuenow={Math.round(health * 100)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${health * 100}%` }} data-high={health > 0.75 || undefined} />
          </span>
          <b className="hud">{Math.round(health * 100)}%</b>
        </figcaption>
      </figure>
      {bug ? (
        <section className={css.bug} style={{ '--tint': BUGS[bug.type].color } as React.CSSProperties}>
          <header>
            <Icon name={`bug_${bug.type}`} size={32} className="text-(--tint)" />
            <div>
              <h3 className="hud">{BUGS[bug.type].name}</h3>
              <span className="flex items-center gap-4">
                <span className="flex text-coin" role="img" aria-label={`Mastery: ${masteryStars(mastery[bug.type].fixed)} of 5 stars`} title="Mastery. Each star makes this kind of repair pay more.">
                  {MASTERY_STARS.map((at) => <Icon key={at} name={mastery[bug.type].fixed >= at ? 'star' : 'star_empty'} size={16} />)}
                </span>
                <span className={css.dots} role="img" aria-label={`Difficulty ${bug.difficulty} of 5`} title={`Difficulty ${bug.difficulty} of 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= bug.difficulty || undefined} />)}</span>
              </span>
            </div>
          </header>
          <p>{BUGS[bug.type].symptom}</p>
        </section>
      ) : (
        <blockquote className={css.brief}>{info.brief}</blockquote>
      )}
      <div className={css.more}>
        <Crew contract={contract} />
        <GoalNote />
      </div>
    </aside>
  );
}
