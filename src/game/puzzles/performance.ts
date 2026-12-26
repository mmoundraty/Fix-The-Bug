import * as z from 'zod/mini';
import { EFFECTS } from '../config/equipment';
import { type Rng, int, pick, shuffle } from '../rng';
import type { EquipmentTiers, Puzzle } from './types';

/** Seats for workers in one stage. */
export const SEATS = 6;
export interface PerformanceSpec {
  /** `rate` is how many packets one worker gets through per second. */
  stages: { name: string; rate: number }[];
  /** Workers per stage at the start. There are never more of them. */
  crew: number[];
  /** Packets per second that have to come out at the end. */
  target: number;
}
/** Workers per stage. */
export type PerformanceSolution = number[];

/** Short enough to stand on a small machine, in the order such things happen. */
const NAMES = ['load', 'parse', 'check', 'sort', 'price', 'draw', 'save', 'send'];
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
/** A line is as fast as its slowest stage. */
export const throughput = ({ stages }: PerformanceSpec, crew: readonly number[]) => Math.min(...stages.map((s, i) => s.rate * crew[i]!));
const needs = ({ stages, target }: PerformanceSpec) => stages.map((s) => Math.ceil(target / s.rate));

/** Puts up to `moves` workers from where there are too many to where there are too few. */
function rebalance(spec: PerformanceSpec, moves: number): number[] {
  const crew = [...spec.crew];
  const need = needs(spec);
  for (let k = 0; k < moves; k++) {
    const from = crew.findIndex((n, i) => n > need[i]!);
    const to = crew.findIndex((n, i) => n < need[i]!);
    if (from < 0 || to < 0) break;
    crew[from]!--;
    crew[to]!++;
  }
  return crew;
}
/** How many workers are still in the wrong place. */
export const lacking = (spec: PerformanceSpec, crew: readonly number[]) => sum(needs(spec).map((n, i) => Math.max(0, n - crew[i]!)));
/** The crew once the refactoring tool has helped. It never does the last move. */
export const helped = (spec: PerformanceSpec, equipment: EquipmentTiers) => rebalance(spec, Math.min(EFFECTS.assist[equipment.refactor_tool]!, lacking(spec, spec.crew) - 1));

function deal(rng: Rng, difficulty: number): { need: number[]; crew: number[] } {
  const count = [3, 3, 4, 4, 5][difficulty - 1]!;
  const moves = [2, 2, 3, 4, 5][difficulty - 1]!;
  for (;;) {
    // At first every stage is equally fast. Later a fast one gets by with a single worker. All of these divide the
    // target, so a worker's speed is always a round number.
    const need = Array.from({ length: count }, () => (difficulty === 1 ? 3 : int(rng, difficulty < 4 ? 2 : 1, 4)));
    const crew = [...need];
    if (difficulty < 4) crew[int(rng, 0, count - 1)]!++;
    const short = shuffle(rng, need.flatMap((n, i) => (n > 2 ? [i] : []))).slice(0, difficulty < 3 ? 1 : 2);
    if (short.length < (difficulty < 3 ? 1 : 2)) continue;
    for (let k = 0; k < moves; k++) {
      const from = pick(rng, short);
      const to = shuffle(rng, crew.flatMap((n, i) => (short.includes(i) || n >= SEATS - 1 ? [] : [i])))[0];
      if (to === undefined || crew[from]! < 2) continue;
      crew[from]!--;
      crew[to]!++;
    }
    const slow = Math.min(...need.map((n, i) => crew[i]! / n));
    if (slow <= 0.5 && need.every((n, i) => crew[i]! <= SEATS && n <= SEATS)) return { need, crew };
  }
}

export const performance: Puzzle<PerformanceSpec, PerformanceSolution> = {
  generate(rng, difficulty) {
    const { need, crew } = deal(rng, difficulty);
    const target = 12 * pick(rng, [1, 2, 5, 10]);
    const names = shuffle(rng, NAMES).slice(0, need.length);
    return { stages: NAMES.filter((n) => names.includes(n)).map((name, i) => ({ name, rate: target / need[i]! })), crew, target };
  },
  solution: z.array(z.int().check(z.nonnegative())).check(z.maxLength(8)),
  /** Anything that is fast enough, with the workers there are. */
  validate: (spec, crew) => crew.length === spec.stages.length && sum(crew) === sum(spec.crew) && throughput(spec, crew) >= spec.target,
  solve: (spec) => rebalance(spec, SEATS * spec.stages.length),
  minMs: (spec, equipment) => 170 * lacking(spec, helped(spec, equipment)),
  code(spec, words) {
    const block = (crew: number[]) => [`export const ${words.thing}Pipeline = {`, ...spec.stages.map((s, i) => `  ${s.name}: { workers: ${crew[i]} },`), `};`];
    return { before: block(spec.crew), after: block(performance.solve(spec)) };
  },
};
