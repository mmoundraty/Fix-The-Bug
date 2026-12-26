import { EFFECTS } from '@/game/config/equipment';
import { execute } from '@/game/engine/commands';
import type { Command } from '@/game/engine/schema';
import { specFor } from '@/game/engine/project';
import { newWorld } from '@/game/engine/world';
import { puzzleFor } from '@/game/puzzles';
import type { Bug, Contract, Ctx, GameEvent, World } from '@/game/types';

export const START = Date.UTC(2026, 0, 5, 9, 0, 0); // a Monday

/** A player at a keyboard, with a clock the test controls. */
export class Table {
  world: World;
  now = START;
  private ids = 0;
  constructor(seed = 1) {
    this.world = newWorld(this.ctx, { id: this.uuid(), seed });
  }
  uuid = () => `00000000-0000-4000-8000-${String(++this.ids).padStart(12, '0')}`;
  get ctx(): Ctx {
    return { now: this.now, uuid: this.uuid };
  }
  wait(ms: number) {
    this.now += ms;
    return this;
  }
  do(command: Command): GameEvent[] {
    // Work on a copy so a refused command leaves no trace, like a rolled-back transaction.
    const next = structuredClone(this.world);
    const events = execute(next, this.ctx, command);
    next.ended = { contracts: [], jobs: [] };
    this.world = next;
    return events;
  }
  get active(): Contract[] {
    return this.world.contracts.filter((c) => c.status === 'active');
  }
  contract(id: string): Contract {
    const found = this.world.contracts.find((c) => c.id === id);
    if (!found) throw new Error('contract is gone');
    return found;
  }
  /** Opens a bug, takes `ms` to solve it properly, submits. */
  fix(contract: Contract, bug: Bug, ms = 8000): GameEvent[] {
    this.do({ type: 'claim', contractId: contract.id, bugId: bug.id });
    this.wait(ms);
    const solution = puzzleFor(bug.type).solve(specFor(contract, bug));
    return this.do({ type: 'repair', contractId: contract.id, bugId: bug.id, solution });
  }
  /** Finishes a whole contract by hand and delivers it. */
  finish(id: string, msPerBug = 8000): GameEvent[] {
    for (let guard = 0; guard < 200; guard++) {
      const contract = this.contract(id);
      const bug = contract.bugs.find((b) => b.status === 'open');
      if (bug) this.fix(contract, bug, msPerBug);
      else if (!contract.green) this.do({ type: 'run_tests', contractId: id });
      else return this.do({ type: 'deliver', contractId: id });
    }
    throw new Error('contract never finished');
  }
  /** Skips ahead in the career without playing through it. */
  promote(level: number, money = 1e12) {
    this.world.player.level = level;
    this.world.player.money = money;
    this.world.player.tokens = EFFECTS.tokenCap[this.world.equipment.server]!;
    // Clear the desk and restock the board for the new level.
    this.world.contracts = [];
    this.do({ type: 'sync' });
    return this;
  }
}
