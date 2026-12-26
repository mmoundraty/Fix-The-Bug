import * as z from 'zod/mini';
import { cap } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { type Rng, chance, int, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

/** Things two tasks cannot use at the same moment. */
export const SHARED = ['file', 'cart', 'server', 'calendar', 'coffee'] as const;
export type Shared = (typeof SHARED)[number];

export interface Task {
  lane: number;
  /** In slots of the timeline. */
  length: number;
  uses: Shared;
  name: string;
  /** Where it starts when the player arrives, and where it starts in one schedule that works. */
  start: number;
  goal: number;
}
export interface RaceConditionSpec {
  lanes: number;
  /** Number of slots. Everything has to end before it. */
  deadline: number;
  /** Lane by lane, each lane from left to right. Tasks in a lane never change places. */
  tasks: Task[];
}
/** The start slot of every task. */
export type RaceConditionSolution = number[];

export interface Clash {
  a: number;
  b: number;
  from: number;
  to: number;
}
/** Every pair of tasks that uses the same thing at the same moment. Also understands positions between two slots. */
export function clashesIn({ tasks }: RaceConditionSpec, starts: readonly number[]): Clash[] {
  const out: Clash[] = [];
  tasks.forEach((one, a) => {
    for (let b = a + 1; b < tasks.length; b++) {
      const two = tasks[b]!;
      if (one.uses !== two.uses || one.lane === two.lane) continue;
      const from = Math.max(starts[a]!, starts[b]!);
      const to = Math.min(starts[a]! + one.length, starts[b]! + two.length);
      if (to - from > 1e-6) out.push({ a, b, from, to });
    }
  });
  return out;
}
/** Moves one task and shoves its neighbours along like wagons. Nothing leaves the track. */
export function shove({ tasks, deadline }: RaceConditionSpec, from: readonly number[], i: number, to: number): number[] {
  const at = [...from];
  const { lane, length } = tasks[i]!;
  const taken = (side: (k: number) => boolean) => tasks.reduce((sum, t, k) => (t.lane === lane && side(k) ? sum + t.length : sum), 0);
  at[i] = Math.max(taken((k) => k < i), Math.min(deadline - length - taken((k) => k > i), to));
  for (let k = i - 1; tasks[k]?.lane === lane; k--) at[k] = Math.min(at[k]!, at[k + 1]! - tasks[k]!.length);
  for (let k = i + 1; tasks[k]?.lane === lane; k++) at[k] = Math.max(at[k]!, at[k - 1]! + tasks[k - 1]!.length);
  return at;
}
/** Can this many slides fix it? One slide changes one lane, so before the last one every clash has to touch that lane. */
function fixable(spec: RaceConditionSpec, at: readonly number[], slides: number): boolean {
  const { tasks, deadline } = spec;
  const clashes = clashesIn(spec, at);
  if (!clashes.length) return true;
  if (!slides) return false;
  return tasks.some(({ lane, length }, i) => {
    if (slides === 1 && !clashes.every(({ a, b }) => tasks[a]!.lane === lane || tasks[b]!.lane === lane)) return false;
    for (let to = 0; to <= deadline - length; to++) {
      const next = shove(spec, at, i, to);
      if (next[i] === to && fixable(spec, next, slides - 1)) return true;
    }
    return false;
  });
}

/** `clashes` and `slides`: how many there are at first, and how many slides it takes at the very least. */
const PLANS = [
  { lanes: 2, deadline: 10, tasks: [4, 5], room: [2, 4], things: 2, clashes: 2, slides: 2 },
  { lanes: 3, deadline: 10, tasks: [6, 7], room: [2, 4], things: 3, clashes: 2, slides: 2 },
  { lanes: 3, deadline: 11, tasks: [7, 8], room: [2, 3], things: 3, clashes: 3, slides: 3 },
  { lanes: 4, deadline: 12, tasks: [9, 10], room: [2, 4], things: 4, clashes: 3, slides: 3 },
  { lanes: 4, deadline: 12, tasks: [11, 12], room: [2, 3], things: 4, clashes: 4, slides: 3 },
] as const;

/** Spreads the free slots of a lane at random before, between and after its tasks. */
function scatter(rng: Rng, lengths: readonly number[], deadline: number): number[] {
  const free = deadline - lengths.reduce((sum, l) => sum + l, 0);
  const cuts = lengths.map(() => int(rng, 0, free)).sort((a, b) => a - b);
  let used = 0;
  return lengths.map((length, i) => (used += length) - length + cuts[i]!);
}

/** Lengths of `count` tasks (2 to 4 slots each) that leave about `room` slots free. */
function measure(rng: Rng, count: number, deadline: number, room: number): number[] {
  const lengths = Array<number>(count).fill(2);
  for (let left = deadline - room - 2 * count; left > 0; left--) {
    const short = lengths.flatMap((l, i) => (l < 4 ? [i] : []));
    if (!short.length) break;
    lengths[pick(rng, short)]!++;
  }
  return lengths;
}

function attempt(rng: Rng, plan: (typeof PLANS)[number], names: readonly string[]): RaceConditionSpec | null {
  const { lanes, deadline } = plan;
  const counts = Array<number>(lanes).fill(1);
  for (let left = int(rng, plan.tasks[0], plan.tasks[1]) - lanes; left > 0; left--) counts[counts.indexOf(Math.min(...counts))]!++;
  const lines = shuffle(rng, counts).map((count) => measure(rng, count, deadline, int(rng, plan.room[0], plan.room[1])));
  const goals = lines.map((lengths) => scatter(rng, lengths, deadline));
  const things = shuffle(rng, SHARED).slice(0, plan.things);
  const tasks: Task[] = [];
  const label = shuffle(rng, names);
  // Hand out the shared things so that the finished schedule works, preferring whatever is in demand already.
  for (const [lane, lengths] of lines.entries()) {
    for (const [k, length] of lengths.entries()) {
      const goal = goals[lane]![k]!;
      const busy = (thing: Shared) => tasks.some((t) => t.uses === thing && t.lane !== lane && t.goal < goal + length && goal < t.goal + t.length);
      const free = things.filter((thing) => !busy(thing));
      if (!free.length) return null;
      const popular = [...free].sort((a, b) => tasks.filter((t) => t.uses === b).length - tasks.filter((t) => t.uses === a).length)[0]!;
      tasks.push({ lane, length, uses: chance(rng, 0.55) ? popular : pick(rng, free), name: label[tasks.length % label.length]!, start: goal, goal });
    }
  }
  const spec = { lanes, deadline, tasks };
  for (let tries = 0; tries < 24; tries++) {
    const starts = lines.flatMap((lengths) => scatter(rng, lengths, deadline));
    if (clashesIn(spec, starts).length < plan.clashes || fixable(spec, starts, plan.slides - 1)) continue;
    return { ...spec, tasks: tasks.map((t, i) => ({ ...t, start: starts[i]! })) };
  }
  return null;
}

/** Tasks stay in their lane, in order, apart from each other and before the deadline. */
function fits({ tasks, deadline }: RaceConditionSpec, starts: readonly number[]): boolean {
  return tasks.every((t, i) => {
    const before = tasks[i - 1];
    const floor = before?.lane === t.lane ? starts[i - 1]! + before.length : 0;
    return starts[i]! >= floor && starts[i]! + t.length <= deadline;
  });
}

export const race_condition: Puzzle<RaceConditionSpec, RaceConditionSolution> = {
  generate(rng, difficulty, words) {
    const plan = PLANS[difficulty - 1]!;
    // Most attempts do not work out, but each costs well under a millisecond and none depends on the last.
    for (;;) {
      const spec = attempt(rng, plan, words.acts);
      if (spec) return spec;
    }
  },
  solution: z.array(z.number().check(z.int(), z.gte(0), z.lte(16))).check(z.maxLength(16)),
  validate: (spec, starts) => starts.length === spec.tasks.length && fits(spec, starts) && clashesIn(spec, starts).length === 0,
  solve: (spec) => spec.tasks.map((t) => t.goal),
  minMs(spec, equipment) {
    const starts = spec.tasks.map((t) => t.start);
    return 350 * Math.max(1, (fixable(spec, starts, 2) ? 2 : 3) - EFFECTS.assist[equipment.refactor_tool]!);
  },
  code(spec, words) {
    const clashing = new Set(clashesIn(spec, spec.tasks.map((t) => t.start)).flatMap(({ a, b }) => [a, b]));
    const fighting = spec.tasks.filter((_, i) => clashing.has(i)).slice(0, 7);
    const block = (order: 'start' | 'goal', wait: string) => [
      `export async function sync${cap(words.things)}() {`,
      ...[...fighting].sort((a, b) => a[order] - b[order]).map((t) => `  ${wait}${t.name}(${t.uses});`),
      `}`,
    ];
    // Nobody waits for anybody; then everybody takes turns.
    return { before: block('start', ''), after: block('goal', 'await ') };
  },
};
