// Moves the player's hands from one repair to the next, so nobody has to hunt for work.
import type { Bug, Contract } from '@/game/types';
import { currentContract, isFixed, openBugAt, openFile, useGame } from '@/stores/game';

const { getState: get, setState: set } = useGame;

export const remaining = (contract: Contract) => contract.bugs.filter((b) => !isFixed(get(), contract, b));

/** The most natural bug to do next: further down this file, then the rest of it, then other files. */
export function nextBug(contract: Contract, from: { fileIndex: number; index: number }, includeBusy = false): Bug | null {
  // Also those with a patch waiting for a verdict: opening one would throw the patch away.
  const busy = new Set(get().snap.jobs.map((j) => j.bugId));
  const files = contract.files.length;
  const distance = (b: Bug) => ((b.fileIndex - from.fileIndex + files) % files) * 1000 + (b.fileIndex === from.fileIndex && b.index < from.index ? 500 : 0) + b.index;
  const pool = remaining(contract).filter((b) => b.index !== from.index && (includeBusy || !busy.has(b.id)));
  return pool.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

/** Goes to a bug, switching files if needed. */
export function goToBug(contract: Contract, bug: Bug): void {
  if (get().fileIndex !== bug.fileIndex) openFile(bug.fileIndex);
  openBugAt(contract, bug);
}

/** Goes to a bug after a pause, unless the player has found something else to do in the meantime. */
export function goLater(contract: Contract, bug: Bug, ms: number): void {
  const { fileIndex } = get();
  setTimeout(() => {
    const s = get();
    if (s.openBug === null && s.fileIndex === fileIndex && s.screen === 'workspace' && !s.overlay && currentContract(s)?.seed === contract.seed) goToBug(contract, bug);
  }, ms);
}

/** After a repair. Does nothing if the player has already moved on by themselves, or if the server sent the repair back. */
export function advance(seed: number, done: { fileIndex: number; index: number }): void {
  const contract = currentContract(get());
  if (contract?.seed !== seed || get().openBug !== done.index || remaining(contract).some((b) => b.index === done.index)) return;
  const next = nextBug(contract, done);
  if (!next || next.fileIndex === done.fileIndex) {
    if (next) openBugAt(contract, next);
    else set({ openBug: null, partial: null });
    return;
  }
  // Leave the finished file on screen for a moment; it earned it.
  set({ openBug: null, partial: null });
  goLater(contract, next, 700);
}

/** Where the hands start when a project opens. */
export function startWork(): void {
  const contract = currentContract(get());
  if (!contract || get().openBug !== null) return;
  const next = nextBug(contract, { fileIndex: get().fileIndex, index: -1 });
  if (next) goToBug(contract, next);
}
