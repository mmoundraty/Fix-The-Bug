'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Meter } from '@/components/meter';
import { PriceKey } from '@/components/price-key';
import { AGENTS, AGENT_MAX_LEVEL, AGENT_STATS, type AgentStat, QUIRKS, STAT_UPGRADES, agentXpToNext } from '@/game/config/agents';
import { BUGS, type BugType } from '@/game/config/bugs';
import { CONTRACTS, type ContractKey } from '@/game/config/contracts';
import { type AgentPower, agentPower } from '@/game/engine/agents';
import { refundFor, upgradeCost } from '@/game/engine/commands';
import { contractInfo } from '@/game/engine/project';
import type { Agent } from '@/game/types';
import { audio } from '@/lib/audio';
import { duration, money } from '@/lib/format';
import { useFocus } from '@/lib/use-focus';
import { send, toast, useGame } from '@/stores/game';
import { AgentAvatar } from './avatar';
import { idleReason, jobLabel } from './labels';
import { agentMood, jobProgress } from './phase';
import css from './team.module.css';

const VALUE: Record<AgentStat, (p: AgentPower) => string> = {
  speed: (p) => `${p.speed.toFixed(1)} a minute`,
  accuracy: (p) => `${Math.round(p.accuracy * 100)}% clean fixes`,
  context: (p) => `Up to difficulty ${Math.min(5, p.context)}`,
  efficiency: (p) => `${Math.round(p.tokens * 100)}% of the usual tokens`,
  multitask: (p) => `${p.slots} at once`,
};

/** One agent's personnel file: what they are on, what they are good at, what they could learn. */
export function AgentFile({ agent, now, onClose }: { agent: Agent; now: number; onClose: () => void }) {
  const snap = useGame((s) => s.snap);
  const el = useRef<HTMLElement>(null);
  const def = AGENTS[agent.type];
  const power = agentPower(snap, agent);
  const mine = snap.jobs.filter((j) => j.agentId === agent.id);
  const mood = agentMood(agent, snap.jobs, now);
  const contracts = snap.contracts.filter((c) => c.status === 'active' && c.kind !== 'tutorial');
  const says = mine.some((j) => j.status === 'active') ? def.lines.start : mine.length ? def.lines.fail : def.lines.idle;
  useFocus(el);
  const assign = (contractId: string | null) => {
    audio.sfx('select_tool');
    void send({ type: 'assign_agent', agentId: agent.id, contractId });
  };
  return (
    <aside ref={el} tabIndex={-1} className={css.file} aria-label={`${agent.name}'s file`} style={{ '--who': def.color } as React.CSSProperties} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}>
      <header>
        <span className={css.photo}><AgentAvatar type={agent.type} seed={agent.seed} mood={mood} size={128} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="hud">{agent.name}</h2>
          <p>{def.name}</p>
          <q>{says}</q>
        </div>
        <button type="button" className="keycap keycap-dark keycap-sm self-start" onClick={onClose} aria-label="Close file"><Icon name="cross" size={16} /></button>
      </header>

      <div className={css.level}>
        <span className="hud">Level {agent.level}</span>
        <Meter value={agent.level >= AGENT_MAX_LEVEL ? 1 : agent.xp / agentXpToNext(agent.level)} label="Experience" color="var(--who)" className="flex-1" />
        <span>{agent.fixed.toLocaleString('en-US')} repaired</span>
      </div>
      <p className={css.quirk}><b>{QUIRKS[agent.quirk].name}.</b> {QUIRKS[agent.quirk].text}.</p>

      <section>
        <h3>Right now</h3>
        {mine.length === 0 && <p className={css.quiet}>{idleReason(snap, agent)}</p>}
        {mine.map((j) => (
          <div key={j.id} className={css.job}>
            <span className="min-w-0 flex-1">
              {jobLabel(snap, j, now)}
              {j.status === 'active' && <Meter value={jobProgress(j, now)} label="Progress" color="var(--color-ai)" className="mt-1.5" />}
            </span>
            {j.status === 'active' && <time>{duration(Math.max(0, j.endsAt - now))}</time>}
            {j.status === 'active' && j.bugId && <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => void send({ type: 'cancel_job', jobId: j.id })}>Stop</button>}
          </div>
        ))}
        <div className={css.where} role="group" aria-label="Works on">
          {agent.type !== 'orchestrator' && contracts.length > 1 && [null, ...contracts].map((c) => (
            <button key={c?.id ?? 'any'} type="button" className={`keycap keycap-sm ${agent.contractId === (c?.id ?? null) ? 'keycap-ai' : 'keycap-dark'}`} aria-pressed={agent.contractId === (c?.id ?? null)} onClick={() => assign(c?.id ?? null)}>
              {c ? contractInfo(c).name : 'Wherever needed'}
            </button>
          ))}
          <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => (audio.sfx('press'), void send({ type: 'pause_agent', agentId: agent.id, paused: !agent.paused }))}>
            <Icon name={agent.paused ? 'play' : 'pause'} size={16} />{agent.paused ? 'Back to work' : 'Take a break'}
          </button>
        </div>
      </section>

      {agent.type === 'orchestrator' ? (
        <section>
          <h3>What the baton does</h3>
          <ul className={css.duties}>
            <li>The whole team works 20% faster.</li>
            <li>Bugs go to whoever is best at them.</li>
            <li>The contract closest to done comes first.</li>
            <li>Uncertain patches are checked, so they never wait for you.</li>
            <li>Without a testing agent, the tests still get run. Slowly.</li>
            <li>Finished work is delivered, and new contracts are taken.</li>
          </ul>
        </section>
      ) : (
        <>
          <section>
            <h3>Skills</h3>
            <p className={css.canfix}>
              {def.specialties.map((b) => <span key={b} data-best style={{ color: BUGS[b].color }}><Icon name={`bug_${b}`} size={20} />{BUGS[b].name}</span>)}
              {def.canFix.map((b) => <span key={b} title={BUGS[b].name}><Icon name={`bug_${b}`} size={20} title={BUGS[b].name} /></span>)}
            </p>
          </section>
          <section>
            <h3>Training</h3>
            <ul className={css.stats}>{AGENT_STATS.map((stat) => <Stat key={stat} agent={agent} stat={stat} value={VALUE[stat](power)} />)}</ul>
          </section>
        </>
      )}
      <History agent={agent} />
      <Goodbye agent={agent} refund={refundFor(snap, agent)} onGone={onClose} />
    </aside>
  );
}

function Stat({ agent, stat, value }: { agent: Agent; stat: AgentStat; value: string }) {
  const { name, text, maxTier } = STAT_UPGRADES[stat];
  const tier = agent.tiers[stat];
  return (
    <li>
      <div className="min-w-0 flex-1">
        <b>{name}</b>
        <span className={css.pips} role="img" aria-label={`${tier} of ${maxTier}`}>{Array.from({ length: maxTier }, (_, i) => <i key={i} data-on={i < tier || undefined} />)}</span>
        <small>{value}</small>
      </div>
      {tier < maxTier ? (
        <span title={text}><PriceKey verb="Train" cost={upgradeCost(agent, stat)} order={() => ({ type: 'upgrade_agent', agentId: agent.id, stat, tier: tier + 1 })} /></span>
      ) : (
        <span className="locked"><Icon name="check" size={16} />Mastered</span>
      )}
    </li>
  );
}

/** Desks are scarce, so early hires can make room for better ones. Asks once, because training is lost. */
function Goodbye({ agent, refund, onGone }: { agent: Agent; refund: number; onGone: () => void }) {
  const [asking, setAsking] = useState(false);
  const leave = async () => {
    if (!(await send({ type: 'dismiss_agent', agentId: agent.id }))) return;
    audio.sfx('panel_close');
    toast(`${agent.name} left with a glowing reference.`, 'info');
    onGone();
  };
  return (
    <section className={css.goodbye}>
      {asking ? (
        <>
          <p>{agent.name} will leave for good. You get {money(refund)} back.</p>
          <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => setAsking(false)} autoFocus>Keep {agent.name}</button>
          <button type="button" className="keycap keycap-err keycap-sm" onClick={() => void leave()}>Say goodbye</button>
        </>
      ) : (
        <button type="button" className="keycap keycap-dark keycap-sm" onClick={() => setAsking(true)}>Let go and free the desk</button>
      )}
    </section>
  );
}

interface Entry {
  id: string;
  kind: 'repair' | 'search' | 'test';
  status: 'done' | 'failed';
  at: number;
  bug: BugType | null;
  contract: ContractKey;
}
/** The last things this agent really did, from the database. */
function History({ agent }: { agent: Agent }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const work = agent.fixed + agent.failed;
  const now = useGame((s) => s.snap.now);
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/agents/${agent.id}`, { signal: stop.signal })
      .then(async (r) => (r.ok ? setEntries(((await r.json()) as { history: Entry[] }).history) : setFailed(true)))
      .catch(() => stop.signal.aborted || setFailed(true));
    return () => stop.abort();
  }, [agent.id, work]);
  if (failed && !entries) return null;
  return (
    <section>
      <h3>Lately</h3>
      {entries?.length === 0 && <p className={css.quiet}>Nothing yet. Everyone starts somewhere.</p>}
      <ol className={css.history}>
        {entries?.slice(0, 8).map((e) => (
          <li key={e.id} data-bad={e.status === 'failed' || undefined}>
            <Icon name={e.bug ? `bug_${e.bug}` : e.kind === 'test' ? 'terminal' : 'search'} size={16} />
            <span className="min-w-0 flex-1 truncate">
              {e.kind === 'test' ? 'Ran the tests' : e.kind === 'search' ? 'Searched for hidden bugs' : e.status === 'done' ? `Repaired ${BUGS[e.bug!].name.toLowerCase()}` : `Gave up on ${BUGS[e.bug!].name.toLowerCase()}`}, {CONTRACTS[e.contract].name}
            </span>
            <time>{duration(Math.max(1000, now - e.at))} ago</time>
          </li>
        ))}
      </ol>
    </section>
  );
}
