'use client';
import { useMemo } from 'react';
import { Icon } from '@/components/icons';
import { Meter } from '@/components/meter';
import { audio } from '@/lib/audio';
import { openOverlay, useGame } from '@/stores/game';
import css from './goal-note.module.css';
import { nextGoal } from './goal';

/** A sticky note on the edge of the monitor. */
export function GoalNote() {
  const snap = useGame((s) => s.snap);
  const goal = useMemo(() => nextGoal(snap), [snap]);
  if (!goal || (!snap.tutorial.done && snap.player.stats.contracts === 0)) return null;
  return (
    <button type="button" key={goal.title} className={css.note} data-ready={goal.progress >= 1 || undefined} onClick={() => (audio.sfx('press'), openOverlay(goal.go))}>
      <Icon name={goal.icon} size={32} />
      <span>
        <b>{goal.title}</b>
        <small>{goal.note}</small>
        {goal.progress < 1 && <Meter value={goal.progress} label={goal.title} />}
      </span>
    </button>
  );
}
