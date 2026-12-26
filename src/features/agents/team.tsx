'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { Meter } from '@/components/meter';
import { Sheet } from '@/components/sheet';
import { AGENTS } from '@/game/config/agents';
import { OFFICE_TIERS } from '@/game/config/office';
import type { Agent, Job } from '@/game/types';
import { audio } from '@/lib/audio';
import { useNow } from '@/lib/use-now';
import { openOverlay, tokensNow, useGame } from '@/stores/game';
import { AgentAvatar } from './avatar';
import { AgentFile } from './file';
import { Hiring } from './hiring';
import { idleReason, jobLabel } from './labels';
import { agentMood, jobProgress } from './phase';
import { Reviews } from './reviews';
import { Switches } from './switches';
import css from './team.module.css';

/** Everyone who works here, what they are doing right now, and who could join. */
export function Team() {
  const snap = useGame((s) => s.snap);
  const picked = useGame((s) => s.agentId);
  const now = useNow();
  const { agents, jobs, player } = snap;
  const desks = OFFICE_TIERS[player.officeTier]!.desks;
  const agent = agents.find((a) => a.id === picked) ?? null;
  const pick = (id: string | null) => {
    audio.sfx('press');
    useGame.setState({ agentId: id });
  };
  // Closing the screen closes the file.
  useEffect(() => () => useGame.setState({ agentId: null }), []);
  return (
    <Sheet title="Team" onClose={() => openOverlay(null)} className={css.team} aside={<p className="hud text-sm text-ink-3">{agents.length} of {desks} desks taken</p>}>
      <div className={css.floor}>
        <Reviews />
        {agents.length > 0 && (
          <ul className={css.badges}>
            {agents.map((a) => (
              <Badge key={a.id} agent={a} job={jobs.find((j) => j.agentId === a.id && j.status === 'active') ?? jobs.find((j) => j.agentId === a.id)} now={now} open={a.id === agent?.id} onOpen={() => pick(a.id === agent?.id ? null : a.id)} />
            ))}
          </ul>
        )}
        <Hiring full={agents.length >= desks} onHired={(id) => pick(id)} />
        <Switches />
      </div>
      {agent && <AgentFile key={agent.id} agent={agent} now={now} onClose={() => pick(null)} />}
    </Sheet>
  );
}

/** A staff badge on a lanyard. The portrait and the bar show the real assignment. */
function Badge({ agent, job, now, open, onOpen }: { agent: Agent; job: Job | undefined; now: number; open: boolean; onOpen: () => void }) {
  const snap = useGame((s) => s.snap);
  const [late] = useState(() => Math.random() * 90);
  const def = AGENTS[agent.type];
  const working = job?.status === 'active';
  return (
    <li>
      <button type="button" className={css.badge} data-review={job?.status === 'review' || undefined} data-paused={agent.paused || undefined} aria-expanded={open} style={{ '--who': def.color, animationDelay: `${late}ms` } as React.CSSProperties} onClick={onOpen}>
        <span className={css.portrait}><AgentAvatar type={agent.type} seed={agent.seed} mood={agentMood(agent, snap.jobs, now)} size={96} /></span>
        <b>{agent.name}</b>
        <small>{def.name.replace(' Agent', '')}, level {agent.level}</small>
        <span className={css.doing}>{job ? jobLabel(snap, job, now) : idleReason(snap, agent, tokensNow({ snap }, now))}</span>
        {working ? <Meter value={jobProgress(job, now)} label="Progress" color="var(--color-ai)" /> : <span className="h-[7px]" />}
        {job?.status === 'review' && <em><Icon name="eye" size={16} /></em>}
      </button>
    </li>
  );
}
