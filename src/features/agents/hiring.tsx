'use client';
import { Icon } from '@/components/icons';
import { PriceKey } from '@/components/price-key';
import { AGENTS, AGENT_TYPES, type AgentType } from '@/game/config/agents';
import { BUGS } from '@/game/config/bugs';
import { hireCost } from '@/game/engine/commands';
import { openOverlay, useGame } from '@/stores/game';
import { AgentAvatar } from './avatar';
import css from './team.module.css';

/** Open positions. The ones still locked show who is coming, as a shadow. */
export function Hiring({ full, onHired }: { full: boolean; onHired: (id: string) => void }) {
  const level = useGame((s) => s.snap.player.level);
  const known = AGENT_TYPES.filter((t) => AGENTS[t].unlockLevel <= level);
  const coming = AGENT_TYPES.filter((t) => AGENTS[t].unlockLevel > level).slice(0, 3);
  return (
    <section aria-label="Hiring">
      <header className={css.heading}>
        <h2 className="hud">Open positions</h2>
        {full && <p>Every desk is taken. <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => openOverlay('shop')}>Find a bigger office</button></p>}
      </header>
      <ul className={css.jobs}>
        {[...known.reverse(), ...coming].map((type) => <Position key={type} type={type} full={full} onHired={onHired} />)}
      </ul>
    </section>
  );
}

function Position({ type, full, onHired }: { type: AgentType; full: boolean; onHired: (id: string) => void }) {
  const agents = useGame((s) => s.snap.agents);
  const locked = useGame((s) => s.snap.player.level < AGENTS[type].unlockLevel);
  const def = AGENTS[type];
  const taken = type === 'orchestrator' && agents.some((a) => a.type === type);
  return (
    <li className={css.position} data-locked={locked || undefined} style={{ '--who': def.color } as React.CSSProperties}>
      <span className={css.applicant}><AgentAvatar type={type} seed={agents.length * 13 + 5} mood={locked ? 'idle' : 'happy'} size={88} /></span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <h3 className="hud">{def.name}</h3>
        <p>{def.role}.</p>
        {def.specialties.length > 0 && (
          <span className={css.skills}>
            {def.specialties.map((b) => <i key={b} style={{ color: BUGS[b].color }} title={`Specialty: ${BUGS[b].name}`}><Icon name={`bug_${b}`} size={24} title={BUGS[b].name} /></i>)}
          </span>
        )}
        <Hire type={type} blocked={taken ? 'One conductor is enough' : full ? 'No free desk' : null} onHired={onHired} />
      </div>
    </li>
  );
}

function Hire({ type, blocked, onHired }: { type: AgentType; blocked: string | null; onHired: (id: string) => void }) {
  const agents = useGame((s) => s.snap.agents);
  return (
    <PriceKey
      className="mt-auto" verb="Hire" blocked={blocked} cost={hireCost({ agents }, type)} level={AGENTS[type].unlockLevel}
      // The id is chosen here so a repeated request can never hire twice.
      order={() => ({ type: 'hire', agentType: type, agentId: crypto.randomUUID() })}
      onDone={() => {
        const newest = useGame.getState().snap.agents.at(-1);
        if (newest) onHired(newest.id);
      }}
    />
  );
}
