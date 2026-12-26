import { BUGS } from '@/game/config/bugs';
import { contractInfo } from '@/game/engine/project';
import type { Agent, Job, Snapshot } from '@/game/types';
import type { AgentMood } from './avatar';
import { jobPhase } from './phase';

const VERBS: Partial<Record<AgentMood, string>> = {
  searching: 'Reading', investigating: 'Investigating', planning: 'Planning a fix for', repairing: 'Repairing', testing: 'Testing the fix for',
};

/** One honest sentence about an assignment, from the server's own record of it. */
export function jobLabel(snap: Pick<Snapshot, 'contracts'>, job: Job, now: number): string {
  const contract = snap.contracts.find((c) => c.id === job.contractId);
  if (!contract) return 'Packing up';
  if (job.kind === 'test') return `Running the tests for ${contractInfo(contract).name}`;
  if (job.kind === 'search') return `Hunting hidden bugs in ${contractInfo(contract).name}`;
  const bug = contract.bugs.find((b) => b.id === job.bugId);
  if (!bug) return 'Packing up';
  const file = contract.files[bug.fileIndex]?.path.split('/').pop() ?? '';
  if (job.status === 'review') return `Wants you to check a patch for ${file}`;
  const phase = jobPhase(job, now);
  return phase === 'searching' ? `Reading ${file}` : `${VERBS[phase]} ${BUGS[bug.type].name.toLowerCase()} in ${file}`;
}

/** Why an agent is not working, in the player's terms. */
export function idleReason(snap: Snapshot, agent: Agent, tokens: number): string {
  if (agent.paused) return 'On a break';
  if (agent.type === 'orchestrator') return snap.agents.length > 1 ? 'Directing the team' : 'Waiting for a team to direct';
  const open = snap.contracts.filter((c) => c.status === 'active' && c.kind !== 'tutorial');
  if (!open.length) return 'Waiting for a contract';
  if (tokens < 8) return 'Out of compute tokens';
  return 'Nothing here for these skills';
}
