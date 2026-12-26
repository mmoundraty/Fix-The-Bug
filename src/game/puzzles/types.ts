import type { ContractDef } from '../config/contracts';
import type { EquipmentKey } from '../config/equipment';
import type { Rng } from '../rng';

export type Words = ContractDef['words'];
export type EquipmentTiers = Record<EquipmentKey, number>;

/** The code the bug lives in, broken and repaired. Same block, two states; line counts may differ. */
export interface CodeBlock {
  before: string[];
  after: string[];
}

/** Any zod schema fits. Puzzles use `zod/mini` because they ship to the browser. */
export interface Schema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

/**
 * One bug mechanic without any rendering. Runs on the client to draw the puzzle and on the
 * server to check the answer, so everything must be a pure function of its arguments.
 */
export interface Puzzle<Spec, Solution> {
  /** Difficulty is 1..5. The result must always be solvable. */
  generate(rng: Rng, difficulty: number, words: Words): Spec;
  /** Shape of an answer. The server parses untrusted input with this before `validate` sees it. */
  solution: Schema<Solution>;
  validate(spec: Spec, solution: Solution): boolean;
  /** A correct answer. Proves solvability in tests and drives the browser tests. */
  solve(spec: Spec): Solution;
  /** The fastest an honest, skilled player could finish, in ms. Faster answers are refused. */
  minMs(spec: Spec, equipment: EquipmentTiers): number;
  code(spec: Spec, words: Words): CodeBlock;
}
