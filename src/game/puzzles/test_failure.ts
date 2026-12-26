import * as z from 'zod/mini';
import { EFFECTS } from '../config/equipment';
import { type Rng, int, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

/** '' is a check on one number alone. */
export type Op = '' | '+' | '-' | '*';
export interface Dial {
  name: string;
  start: number;
  goal: number;
}
export interface Check {
  op: Op;
  /** Indices of the numbers it looks at. The same one twice when it looks at one number alone. */
  a: number;
  b: number;
  want: number;
}
export interface TestFailureSpec {
  /** What the numbers belong to, in the client's words. */
  thing: string;
  dials: Dial[];
  checks: Check[];
}
/** The value of every number. */
export type TestFailureSolution = number[];

/** Every number can be turned from here to there. */
export const LOWEST = 1;
export const HIGHEST = 20;

/** What a check measures at the moment. */
export function reading({ op, a, b }: Pick<Check, 'op' | 'a' | 'b'>, values: readonly number[]): number {
  const [x, y] = [values[a]!, values[b]!];
  return op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x;
}
export const passes = (check: Check, values: readonly number[]) => reading(check, values) === check.want;

const NAMES = ['width', 'height', 'gap', 'size', 'limit', 'delay', 'speed', 'depth', 'price', 'count'];

/**
 * What the checks look at. From the third plan on they lean on each other, but there is always a thread to pull: a
 * number that is given, or (last plan) a sum and a difference of the same two numbers.
 */
const PLANS: readonly { dials: number; checks: readonly (readonly [Op | 'any', number, number])[] }[] = [
  { dials: 2, checks: [['', 0, 0], ['', 1, 1]] },
  { dials: 3, checks: [['', 0, 0], ['', 1, 1], ['', 2, 2]] },
  { dials: 3, checks: [['', 0, 0], ['+', 0, 1], ['any', 1, 2]] },
  { dials: 3, checks: [['', 0, 0], ['any', 0, 1], ['*', 1, 2], ['+', 0, 2]] },
  { dials: 4, checks: [['+', 0, 1], ['-', 0, 1], ['*', 1, 2], ['any', 2, 3], ['+', 0, 3]] },
];

function attempt(rng: Rng, plan: (typeof PLANS)[number], thing: string): TestFailureSpec {
  const names = shuffle(rng, NAMES);
  const multiplied = new Set(plan.checks.flatMap(([op, a, b]) => (op === '*' ? [a, b] : [])));
  const dials = Array.from({ length: plan.dials }, (_, i) => {
    // Numbers that get multiplied stay small enough to do in your head.
    const goal = multiplied.has(i) ? int(rng, 2, 9) : int(rng, 3, 16);
    const away = int(rng, 2, 7) * pick(rng, [-1, 1]);
    return { name: names[i]!, goal, start: goal + away };
  });
  const goals = dials.map((d) => d.goal);
  const checks = plan.checks.map(([kind, one, two]): Check => {
    const op = kind === 'any' ? pick(rng, ['+', '-'] as const) : kind;
    // A difference reads best when it is a plain positive number.
    const [a, b] = op === '-' && goals[one]! < goals[two]! ? [two, one] : [one, two];
    return { op, a, b, want: reading({ op, a, b }, goals) };
  });
  return { thing, dials, checks: shuffle(rng, checks) };
}

export const test_failure: Puzzle<TestFailureSpec, TestFailureSolution> = {
  generate(rng, difficulty, { thing }) {
    const plan = PLANS[difficulty - 1]!;
    // Every check fails at first, no number starts outside its range, and no two answers are the same.
    for (;;) {
      const spec = attempt(rng, plan, thing);
      const starts = spec.dials.map((d) => d.start);
      const distinct = new Set(spec.dials.map((d) => d.goal)).size === plan.dials;
      if (distinct && starts.every((v) => v >= LOWEST && v <= HIGHEST) && spec.checks.every((c) => !passes(c, starts) && c.want > 0)) return spec;
    }
  },
  solution: z.array(z.number().check(z.int(), z.gte(LOWEST), z.lte(HIGHEST))).check(z.maxLength(8)),
  validate: ({ dials, checks }, values) => values.length === dials.length && checks.every((c) => passes(c, values)),
  solve: ({ dials }) => dials.map((d) => d.goal),
  minMs: ({ dials }, equipment) => 350 * Math.max(1, dials.length - EFFECTS.assist[equipment.refactor_tool]!),
  code({ thing, dials, checks }) {
    const block = (when: 'start' | 'goal') => {
      const lines = [`const ${thing} = {`];
      for (let i = 0; i < dials.length; i += 2) lines.push(`  ${dials.slice(i, i + 2).map((d) => `${d.name}: ${d[when]},`).join(' ')}`);
      const of = (i: number) => `${thing}.${dials[i]!.name}`;
      return [...lines, `};`, ...checks.map((c) => `expect(${of(c.a)}${c.op && ` ${c.op} ${of(c.b)}`}).toBe(${c.want});`)];
    };
    return { before: block('start'), after: block('goal') };
  },
};
