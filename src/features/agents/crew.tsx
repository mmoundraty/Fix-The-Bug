'use client';
import { plural } from '@/lib/format';
import { Meter } from '@/components/meter';
import type { Contract } from '@/game/types';
import { useNow } from '@/lib/use-now';
import { openOverlay, tokensNow, useGame } from '@/stores/game';
import { AgentAvatar } from './avatar';
import css from './crew.module.css';
import { jobLabel } from './labels';
import { jobPhase, jobProgress } from './phase';

/** Who is helping with this contract at this moment, and why anybody is not. */
export function Crew({ contract }: { contract: Contract }) {
  const snap = useGame((s) => s.snap);
  const now = useNow();
  const { agents, jobs } = snap;
  if (!agents.length) return null;
  const active = jobs.filter((j) => j.status === 'active');
  const here = active.filter((j) => j.contractId === contract.id);
  const elsewhere = new Set(active.filter((j) => j.contractId !== contract.id).map((j) => j.agentId)).size;
  const free = agents.filter((a) => a.type !== 'orchestrator' && !a.paused && !jobs.some((j) => j.agentId === a.id)).length;
  const dry = free > 0 && tokensNow({ snap }, now) < 8;
  const notes = [elsewhere > 0 && `${elsewhere} on other contracts`, free > 0 && !dry && `${plural(free, 'agent')} free`].filter(Boolean);
  return (
    <section className={css.crew} aria-label="Agents at work">
      <ul>
        {here.map((job) => {
          const agent = agents.find((a) => a.id === job.agentId);
          return agent && (
            <li key={job.id}>
              <button type="button" onClick={() => (useGame.setState({ agentId: agent.id }), openOverlay('team'))}>
                <AgentAvatar type={agent.type} seed={agent.seed} mood={jobPhase(job, now)} size={40} />
                <span>
                  <b>{agent.name}</b>
                  <small>{jobLabel(snap, job, now)}</small>
                  <Meter value={jobProgress(job, now)} label={`${agent.name}'s progress`} color="var(--color-ai)" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {dry && <p data-warn>Out of compute tokens. Every bug you fix brings some back.</p>}
      {notes.length > 0 && <p>{notes.join(', ')}</p>}
    </section>
  );
}
