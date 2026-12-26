import * as z from 'zod/mini';
import { EFFECTS } from '../config/equipment';
import { type Rng, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

/** Connector shapes. Two packages hold together when the tab of one and the slot of the next are the same. */
const JOINTS = ['round', 'square', 'point', 'twin', 'dovetail', 'step', 'crown'] as const;
export type Joint = (typeof JOINTS)[number];

export interface Package {
  name: string;
  /** Slot on the left. */
  takes: Joint;
  /** Tab on the right. */
  gives: Joint;
}
export interface DependencySpec {
  /** What the power supply in front gives and the app at the end takes. */
  source: Joint;
  app: Joint;
  /** From left to right. `null` is a hole. */
  chain: (Package | null)[];
  /** Loose packages. There can be more of them than holes. */
  tray: Package[];
  things: string;
}
/** The package in each hole from left to right, as an index in the tray. */
export type DependencySolution = number[];

// All invented. If one of these ever shows up on a real registry, that is on them.
const NAMES = [
  'almost-json', 'tiny-regret', 'boolean-ish', 'moist-cache', 'shy-logger', 'half-a-date', 'one-more-lib', 'soft-crash', 'loud-mutex', 'brave-regex',
  'grumpy-url', 'vague-types', 'nearly-utf8', 'sudo-please', 'tired-timer', 'wet-float', 'damp-array', 'cron-ish', 'hopeful-math', 'beige-theme',
  'gentle-panic', 'round-wheel', 'usually-true', 'dusty-enum', 'sleepy-retry', 'odd-enough', 'lost-socket', 'rude-parser', 'big-oh-well', 'mostly-sync',
];

/** An open joint is missing a package on at least one side. */
export type Hold = 'open' | 'holds' | 'wrong';
/** Every joint from the power supply to the app, with these packages in the holes. */
export function joints({ source, app, chain, tray }: DependencySpec, seats: readonly (number | null)[]): Hold[] {
  let hole = 0;
  let gives: Joint | undefined = source;
  const row = chain.map((p) => p ?? tray[seats[hole++] ?? -1]);
  return [...row, { takes: app, gives: app }].map((p) => {
    const hold = !gives || !p ? 'open' : gives === p.takes ? 'holds' : 'wrong';
    gives = p?.gives;
    return hold;
  });
}

const holesIn = ({ chain }: DependencySpec) => chain.filter((p) => !p).length;
/** Every way to fill the holes so that all joints hold. */
function solutions(spec: DependencySpec, seats: number[] = []): number[][] {
  if (joints(spec, seats).includes('wrong')) return [];
  if (seats.length === holesIn(spec)) return [seats];
  return spec.tray.flatMap((_, i) => (seats.includes(i) ? [] : solutions(spec, [...seats, i])));
}
/** Packages that fit somewhere on their own. The more of them there are, the more of them are wrong. */
const temptations = (spec: DependencySpec) =>
  spec.tray.flatMap((_, i) => Array.from({ length: holesIn(spec) }, (_, h) => joints(spec, [...Array<null>(h).fill(null), i])).filter((j) => !j.includes('wrong'))).length;

/** Holes next to each other depend on each other. How many in a row, and how many packages there are in all. */
const RUNS = [[2], [3], [2, 2], [1, 3], [2, 3]];
const LENGTH = [4, 4, 6, 7, 8];
const KINDS = [4, 4, 5, 5, 6];

function attempt(rng: Rng, level: number, things: string): DependencySpec {
  const length = LENGTH[level]!;
  const runs = RUNS[level]!.join();
  const holes = RUNS[level]!.reduce((a, b) => a + b);
  let pattern: string[];
  do pattern = shuffle(rng, [...'_'.repeat(holes), ...'#'.repeat(length - holes)]);
  while (pattern.join('').match(/_+/g)!.map((r) => r.length).sort().join() !== runs);

  const kinds = shuffle(rng, JOINTS).slice(0, KINDS[level]);
  const other = (joint?: Joint) => pick(rng, kinds.filter((k) => k !== joint));
  const line = [other()];
  while (line.length <= length) line.push(other(line.at(-1)));
  const labels = shuffle(rng, NAMES);
  const all = line.slice(1).map((gives, i): Package => ({ name: labels[i]!, takes: line[i]!, gives }));
  const tray = all.filter((_, i) => pattern[i] === '_');
  // One package too many, and it looks like it belongs.
  if (level > 2) {
    const takes = pick(rng, tray).takes;
    tray.push({ name: labels[length]!, takes, gives: other(takes) });
  }
  return { source: line[0]!, app: line[length]!, chain: all.map((p, i) => (pattern[i] === '_' ? null : p)), tray: shuffle(rng, tray), things };
}

const camel = (name: string) => name.replace(/-(.)/g, (_, c: string) => c.toUpperCase());

export const dependency: Puzzle<DependencySpec, DependencySolution> = {
  generate(rng, difficulty, words) {
    let best = attempt(rng, difficulty - 1, words.things);
    let score = -1;
    // One way to solve it, and plenty of ways to think you have.
    for (let i = 0; i < 40; i++) {
      const spec = attempt(rng, difficulty - 1, words.things);
      const rating = temptations(spec);
      if (rating > score && solutions(spec).length === 1) [best, score] = [spec, rating];
    }
    return best;
  },
  solution: z.array(z.int()).check(z.maxLength(8)),
  validate: (spec, seats) =>
    seats.length === holesIn(spec) && new Set(seats).size === seats.length && seats.every((i) => i in spec.tray) && joints(spec, seats).every((j) => j === 'holds'),
  solve: (spec) => solutions(spec)[0]!,
  minMs: (spec, equipment) => 400 * Math.max(1, holesIn(spec) - EFFECTS.assist[equipment.refactor_tool]!),
  code(spec) {
    const missing = solutions(spec)[0]!.map((i) => spec.tray[i]!.name).sort();
    const block = (from: (name: string) => string) => [
      `import { ${spec.things} } from './${spec.things}';`,
      ...missing.map((name) => `import ${camel(name)} from '${from(name)}';`),
      '',
      `export const app = start(${spec.things}, ${camel(missing[0]!)});`,
    ];
    return { before: block(() => '???'), after: block((name) => name) };
  },
};
