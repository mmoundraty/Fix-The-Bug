import { describe, expect, it } from 'vitest';
import { idleReason } from '@/features/agents/labels';
import { ECONOMY } from '@/game/config/economy';
import { toSnapshot } from '@/game/engine/snapshot';
import { Table } from './helpers';

describe('what an idle agent says', () => {
  /** One senior and one contract with a single bug left. */
  const desk = (tokens: number) => {
    const t = new Table(11).promote(60);
    t.world.player.officeTier = 4;
    t.world.player.autoAccept = false;
    t.do({ type: 'accept', contractId: t.world.contracts.find((c) => c.status === 'offered' && c.kind === 'standard')!.id });
    const [contract] = t.active;
    for (const bug of contract!.bugs.slice(1)) bug.status = 'fixed';
    contract!.bugs[0]!.status = 'open';
    t.world.player.tokens = tokens;
    t.do({ type: 'hire', agentType: 'senior', agentId: t.uuid() });
    return t;
  };
  const says = (t: Table) => (t.world.jobs.length ? 'working' : idleReason(toSnapshot(t.world, t.now), t.world.agents[0]!));

  it('is true: out of compute, on a break, nothing on the desk', () => {
    const t = desk(0);
    expect(says(t)).toBe('Out of compute tokens');
    t.do({ type: 'pause_agent', agentId: t.world.agents[0]!.id, paused: true });
    expect(says(t)).toBe('On a break');
    t.do({ type: 'pause_agent', agentId: t.world.agents[0]!.id, paused: false });
    t.do({ type: 'abandon', contractId: t.active[0]!.id });
    expect(says(t)).toBe('Waiting for a contract');
  });

  it('leaves a bug to the player who said stop, for a while', () => {
    const t = desk(10_000);
    expect(says(t)).toBe('working');
    t.do({ type: 'cancel_job', jobId: t.world.jobs[0]!.id });
    expect(says(t)).toBe('Leaving that one to you');
    // Whoever says stop and then forgets about it finds the agent back at work.
    t.wait(ECONOMY.claimMs).do({ type: 'sync' });
    expect(says(t)).toBe('working');
  });
});
