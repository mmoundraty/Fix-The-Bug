import type { Agent, Job } from '@/game/types';
import type { AgentMood } from './avatar';

/** The stages a repair goes through on screen, as shares of the job's real, server-set duration. */
const STAGES: readonly (readonly [number, AgentMood])[] = [[0.12, 'searching'], [0.3, 'investigating'], [0.42, 'planning'], [0.85, 'repairing'], [1.01, 'testing']];

export const jobProgress = (job: Pick<Job, 'startedAt' | 'endsAt'>, now: number) => Math.min(1, Math.max(0, (now - job.startedAt) / Math.max(1, job.endsAt - job.startedAt)));

export function jobPhase(job: Pick<Job, 'kind' | 'startedAt' | 'endsAt'>, now: number): AgentMood {
  if (job.kind === 'test') return 'testing';
  if (job.kind === 'search') return 'searching';
  const t = jobProgress(job, now);
  return STAGES.find(([until]) => t < until)![1];
}

/** What an agent is doing, read from its actual assignments. */
export function agentMood(agent: Pick<Agent, 'id' | 'paused'>, jobs: readonly Job[], now: number): AgentMood {
  const mine = jobs.filter((j) => j.agentId === agent.id);
  const active = mine.find((j) => j.status === 'active');
  if (active) return jobPhase(active, now);
  if (mine.some((j) => j.status === 'review')) return 'review';
  return agent.paused ? 'sleeping' : 'idle';
}
