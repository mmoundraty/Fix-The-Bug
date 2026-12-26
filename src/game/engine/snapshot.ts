import type { Snapshot, World } from '../types';
import { patchFor } from './project';

/** What the player may know: no hidden bugs, no seeds of future rolls, no spoilers about flawed patches. */
export function toSnapshot(world: World, now: number): Snapshot {
  const patches: Snapshot['patches'] = {};
  for (const job of world.jobs) {
    if (job.status !== 'review') continue;
    const contract = world.contracts.find((c) => c.id === job.contractId);
    const bug = contract?.bugs.find((b) => b.id === job.bugId);
    if (contract && bug) patches[job.id] = patchFor(contract, bug, job.seed, job.flawed);
  }
  const { ended: _ended, ...rest } = world;
  return {
    ...rest,
    now,
    patches,
    player: { ...world.player, seed: 0, rolls: 0 },
    contracts: world.contracts.map((c) => ({ ...c, bugs: c.bugs.filter((b) => b.status !== 'hidden') })),
    jobs: world.jobs.map((j) => ({ ...j, seed: 0, flawed: false })),
  };
}
