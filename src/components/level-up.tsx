'use client';
import { useEffect, useState } from 'react';
import { AgentAvatar } from '@/features/agents/avatar';
import type { AgentType } from '@/game/config/agents';
import { CAREER, type Unlock, unlocksAt } from '@/game/config/levels';
import { audio } from '@/lib/audio';
import { onEvents, useGame } from '@/stores/game';
import { Icon, type IconName } from './icons';
import css from './level-up.module.css';

const KIND: Record<Unlock['kind'], { label: string; icon: (key: string) => IconName }> = {
  bug: { label: 'New bug type', icon: (k) => `bug_${k}` as IconName },
  equipment: { label: 'In the shop', icon: (k) => `eq_${k}` as IconName },
  contract: { label: 'New clients', icon: () => 'briefcase' },
  agent: { label: 'For hire', icon: () => 'team' },
  office: { label: 'New office', icon: () => 'monitor' },
  feature: { label: 'Unlocked', icon: () => 'unlock' },
  modifier: { label: 'New contract twist', icon: () => 'sparkle' },
  career: { label: 'Promoted', icon: () => 'trophy' },
};

/** One new thing, with a picture and what kind of thing it is. */
export function UnlockLine({ unlock: u, note }: { unlock: Unlock; note?: string }) {
  return (
    <>
      {u.kind === 'agent' ? <AgentAvatar type={u.key as AgentType} seed={7} size={32} /> : <Icon name={KIND[u.kind].icon(u.key)} size={24} />}
      <span><small>{note ?? KIND[u.kind].label}</small>{u.name}</span>
    </>
  );
}

/** What a level brought. Several levels at once are one celebration. */
function News({ levels }: { levels: readonly number[] }) {
  const level = levels[levels.length - 1]!;
  const promotion = CAREER.findLast((c) => levels.includes(c.level));
  const unlocks = levels.flatMap(unlocksAt).filter((u) => u.kind !== 'career').slice(0, 5);
  return (
    <>
      <span className={css.badge}>{level}</span>
      <span className={css.words}>
        <b>{promotion ? promotion.title : `Level ${level}`}</b>
        {promotion && <small>Promoted at level {promotion.level}</small>}
      </span>
      {unlocks.length > 0 && (
        <ul>
          {unlocks.map((u) => <li key={u.kind + u.key + u.name}><UnlockLine unlock={u} /></li>)}
        </ul>
      )}
    </>
  );
}

const promoted = (levels: readonly number[]) => (CAREER.some((c) => levels.includes(c.level)) ? '' : undefined);

/** Part of the delivery screen: keeps its space from the start, so nothing jumps when it lands. */
export function LevelCard({ levels, shown }: { levels: readonly number[]; shown: boolean }) {
  useEffect(() => {
    if (shown) audio.sfx('level_up');
  }, [shown]);
  return <div className={css.card} data-shown={shown || undefined} data-big={promoted(levels)}><News levels={levels} /></div>;
}

/** Levels gained while working slide over the top bar, say what is new, and leave. */
export function LevelUp() {
  const [levels, setLevels] = useState<number[] | null>(null);
  useEffect(
    () =>
      onEvents((events) => {
        const gained = events.flatMap((e) => (e.type === 'level_up' ? [e.level] : []));
        // An open receipt and the away report celebrate their own.
        const { receipt } = useGame.getState();
        if (!gained.length || events.some((e) => e.type === 'away' || e === receipt?.result)) return;
        audio.sfx('level_up');
        setLevels(gained);
      }),
    [],
  );
  useEffect(() => {
    if (!levels) return;
    const t = setTimeout(() => setLevels(null), 4200);
    return () => clearTimeout(t);
  }, [levels]);
  if (!levels) return null;
  return (
    <button type="button" key={levels.join()} className={css.banner} data-big={promoted(levels)} onClick={() => setLevels(null)} aria-label={`Level ${levels[levels.length - 1]} reached. Dismiss`}>
      <News levels={levels} />
    </button>
  );
}
