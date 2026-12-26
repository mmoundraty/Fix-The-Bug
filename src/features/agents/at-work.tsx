'use client';
import { useMemo } from 'react';
import { Icon } from '@/components/icons';
import type { Agent, Job } from '@/game/types';
import { useNow } from '@/lib/use-now';
import { openOverlay, serverNow, useGame } from '@/stores/game';
import css from './at-work.module.css';
import { AgentAvatar, type AgentMood } from './avatar';
import { jobPhase } from './phase';

const DOING: Partial<Record<AgentMood, string>> = { searching: 'reading', investigating: 'investigating', planning: 'planning a fix', repairing: 'writing the fix', testing: 'testing it' };

/**
 * An agent on this block. The caret is timed by the server's own start and end of the job. The code stays broken
 * until the server says otherwise: nothing here ever pretends to be a finished repair.
 */
export function AtWork({ agent, job, lines }: { agent: Agent; job: Job; lines: number }) {
  const now = useNow();
  const phase = jobPhase(job, now);
  const { id, startedAt, endsAt } = job;
  // Negative, so the caret starts where the job already is. Only computed when the job changes: the animation keeps
  // time by itself, and moving its start while it runs would make it run ahead of the real work.
  const style = useMemo(() => ({ '--time': `${endsAt - startedAt}ms`, '--late': `${startedAt - serverNow()}ms`, '--n': lines }) as React.CSSProperties, [startedAt, endsAt, lines]);
  const key = `${id}:${startedAt}:${endsAt}`;
  return (
    <>
      <span key={key} className={css.walk} style={style} data-writing={phase === 'repairing' || undefined} aria-hidden><i /></span>
      <span className={css.tag}>
        <AgentAvatar type={agent.type} seed={agent.seed} mood={phase} size={36} />
        <span><b>{agent.name}</b> is {DOING[phase]}</span>
        <i key={key} className={css.bar} style={style} />
      </span>
    </>
  );
}

/** A finished patch the agent does not trust. */
export function AskForReview({ agent }: { agent: Agent }) {
  return (
    <button type="button" className={css.ask} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => (e.stopPropagation(), openOverlay('team'))}>
      <AgentAvatar type={agent.type} seed={agent.seed} mood="review" size={36} />
      <span><b>{agent.name}</b> has a patch for this. Is it any good?</span>
      <Icon name="eye" size={16} />
    </button>
  );
}

/** Whoever is busy in a file, as heads next to its name. */
export function Heads({ contractId, bugIds }: { contractId: string; bugIds: readonly string[] }) {
  const jobs = useGame((s) => s.snap.jobs);
  const agents = useGame((s) => s.snap.agents);
  const busy = jobs.filter((j) => j.contractId === contractId && j.status === 'active' && j.bugId && bugIds.includes(j.bugId));
  if (!busy.length) return null;
  return (
    <span className={css.heads} data-heads>
      {busy.slice(0, 3).map((j) => {
        const agent = agents.find((a) => a.id === j.agentId);
        return agent && <AgentAvatar key={j.id} type={agent.type} seed={agent.seed} mood="repairing" size={24} />;
      })}
    </span>
  );
}
