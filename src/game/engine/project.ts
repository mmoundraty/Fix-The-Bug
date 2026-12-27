// Turns a contract's seed into files, bugs and code. Everything here can be recomputed at any
// time from the stored seeds, so the database never holds generated code.
import { FILLER, imports, names } from '../code/snippets';
import { BUGS, BUG_TYPES, type BugType, MAX_DIFFICULTY, bugValue } from '../config/bugs';
import { CONTRACTS, type ContractKey } from '../config/contracts';
import { ECONOMY, MODIFIERS, type Modifier } from '../config/economy';
import { type CodeBlock, puzzleFor } from '../puzzles';
import type { CorruptionSpec } from '../puzzles/corruption';
import { type Rng, chance, createRng, hashSeed, int, pick, shuffle, weighted } from '../rng';
import type { Bug, Contract, ProjectFile } from '../types';

type PlannedBug = Pick<Bug, 'index' | 'fileIndex' | 'type' | 'difficulty' | 'seed'> & { hidden: boolean };
export interface ProjectPlan {
  files: ProjectFile[];
  bugs: PlannedBug[];
  effort: number;
  parSeconds: number;
}

export const MAX_BUGS_PER_FILE = 5;

/** Newly unlocked bug types start gentle and catch up with the contract over the next levels. */
function difficultyFor(rng: Rng, type: BugType, level: number, [min, max]: readonly [number, number]) {
  const allowed = 1 + Math.floor((level - BUGS[type].unlockLevel) / ECONOMY.levelsPerDifficulty);
  return Math.max(1, Math.min(MAX_DIFFICULTY, allowed, int(rng, min, max)));
}

function pickTypes(rng: Rng, count: number, level: number, modifier: Modifier | null): BugType[] {
  const open = BUG_TYPES.filter((t) => BUGS[t].unlockLevel <= level);
  const newest = Math.max(...open.map((t) => BUGS[t].unlockLevel));
  const used = new Map<BugType, number>();
  return Array.from({ length: count }, () => {
    const type = weighted(
      rng,
      open.map((t) => {
        let weight: number = t === 'corruption' || t === 'syntax' ? ECONOMY.bugWeights[t] : ECONOMY.bugWeights.other;
        if (t === 'corruption' && modifier === 'legacy') weight *= MODIFIERS.legacy.corruption;
        if (BUGS[t].unlockLevel === newest && newest > 1) weight *= ECONOMY.newestBugWeight;
        return [t, weight / (1 + (used.get(t) ?? 0) * ECONOMY.bugCrowding)] as const;
      }),
    );
    used.set(type, (used.get(type) ?? 0) + 1);
    return type;
  });
}

type PlanInput = Pick<Contract, 'key' | 'seed' | 'level' | 'modifier' | 'kind'>;

export function planProject(input: PlanInput, hiddenMult = 1): ProjectPlan {
  const { key, seed, level, modifier, kind } = input;
  const def = CONTRACTS[key];
  const rng = createRng(hashSeed(seed, 'plan'));

  if (kind === 'tutorial') {
    const bugs: PlannedBug[] = (['corruption', 'syntax'] as const).map((type, index) => ({
      index,
      fileIndex: 0,
      type,
      difficulty: 1,
      seed: hashSeed(seed, 'bug', index),
      hidden: false,
    }));
    return summarize([{ index: 0, path: def.paths[0]!, seed: hashSeed(seed, 'file', 0) }], bugs);
  }

  const bugCount = int(rng, ...def.bugs);
  const fileCount = Math.min(def.paths.length, Math.max(int(rng, ...def.files), Math.ceil(bugCount / MAX_BUGS_PER_FILE)));
  const files = shuffle(rng, def.paths)
    .slice(0, fileCount)
    .map((path, index) => ({ index, path, seed: hashSeed(seed, 'file', index) }));

  const hiddenShare = level < ECONOMY.hiddenFromLevel || kind !== 'standard' ? 0 : modifier === 'undocumented' ? MODIFIERS.undocumented.hiddenShare : ECONOMY.hiddenShare;
  const hiddenCount = Math.floor(bugCount * hiddenShare * hiddenMult);
  const types = pickTypes(rng, bugCount, level, modifier);
  const bugs = types.map((type, index): PlannedBug => ({
    index,
    // Every file gets work before any file gets a second helping.
    fileIndex: index % fileCount,
    type,
    difficulty: difficultyFor(rng, type, level, def.difficulty),
    seed: hashSeed(seed, 'bug', index),
    hidden: false,
  }));
  // The first file always opens with something visible to do.
  for (const bug of shuffle(rng, bugs.filter((b) => b.index !== 0)).slice(0, hiddenCount)) bug.hidden = true;
  return summarize(files, bugs);
}

function summarize(files: ProjectFile[], bugs: PlannedBug[]): ProjectPlan {
  const par = (b: PlannedBug) => BUGS[b.type].parSeconds * (1 + (b.difficulty - 1) * ECONOMY.parPerDifficulty) + ECONOMY.parPerBug;
  return {
    files,
    bugs,
    effort: bugs.reduce((sum, b) => sum + bugValue(b.type, b.difficulty), 0),
    parSeconds: Math.round(bugs.reduce((sum, b) => sum + par(b), 0) + files.length * ECONOMY.parPerFile + ECONOMY.parBase),
  };
}

type SpecSource = Pick<Contract, 'key' | 'kind'>;
type BugSource = Pick<Bug, 'type' | 'seed' | 'difficulty'>;

/** The very first thing a new player cleans is the title of the game. */
export const TITLE_LINES = ['/*', '', '', '', ' */'];

/** The one way to get a bug's puzzle. Client and server must both come through here. */
export function specFor(contract: SpecSource, bug: BugSource): unknown {
  const spec = puzzleFor(bug.type).generate(createRng(bug.seed), bug.difficulty, CONTRACTS[contract.key].words);
  if (contract.kind === 'tutorial' && bug.type === 'corruption') {
    return { ...(spec as CorruptionSpec), lines: TITLE_LINES, cols: 70, rows: TITLE_LINES.length * 3, thickness: 0.75 };
  }
  return spec;
}

export const codeFor = (contract: SpecSource, bug: BugSource): CodeBlock =>
  puzzleFor(bug.type).code(specFor(contract, bug), CONTRACTS[contract.key].words);

export type FileSection =
  | { kind: 'clean'; key: string; lines: string[] }
  | { kind: 'bug'; key: string; bug: Bug; code: CodeBlock };

/** Lays out one file: imports, then bug blocks with ordinary code between them. Hidden bugs look like clean code. */
export function composeFile(contract: SpecSource, file: ProjectFile, bugs: readonly Bug[]): FileSection[] {
  const words = CONTRACTS[contract.key].words;
  const rng = createRng(file.seed);
  const filler = shuffle(rng, FILLER);
  const sections: FileSection[] = [];
  if (contract.kind !== 'tutorial') sections.push({ kind: 'clean', key: 'imports', lines: imports(rng, words) });
  const mine = bugs.filter((b) => b.fileIndex === file.index).sort((a, b) => a.index - b.index);
  mine.forEach((bug, i) => {
    sections.push({ kind: 'bug', key: `bug-${bug.index}`, bug, code: codeFor(contract, bug) });
    const next = filler[i % filler.length]!;
    if (i < mine.length - 1 || chance(rng, 0.7)) sections.push({ kind: 'clean', key: `fill-${bug.index}`, lines: next(names(rng, words)) });
  });
  return sections;
}

/** The patch an agent submits for review. A flawed one contains something visibly odd. */
export function patchFor(contract: SpecSource, bug: BugSource, jobSeed: number, flawed: boolean): { before: string[]; after: string[] } {
  const { before, after } = codeFor(contract, bug);
  if (!flawed) return { before, after };
  const rng = createRng(hashSeed(jobSeed, 'flaw'));
  const lines = [...after];
  const at = pick(rng, lines.flatMap((l, i) => (l.trim().length > 6 ? [i] : [])));
  const line = lines[at]!;
  const flaw = int(rng, 0, 2);
  if (flaw === 0) lines.splice(at, 0, line);
  else if (flaw === 1) lines[at] = line.replace(/[;)}\]]$/, '') + ' ~~#%@&';
  else {
    const mid = Math.floor(line.length / 2);
    lines[at] = line.slice(0, mid) + '¤¤¤' + line.slice(mid + 3);
  }
  return { before, after: lines };
}

export const contractInfo = (contract: { key: ContractKey; client: number }) => ({
  ...CONTRACTS[contract.key],
  ...CONTRACTS[contract.key].clients[contract.client % CONTRACTS[contract.key].clients.length]!,
});
