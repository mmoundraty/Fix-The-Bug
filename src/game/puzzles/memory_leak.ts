import * as z from 'zod/mini';
import { names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { float, int, shuffle } from '../rng';
import type { Puzzle } from './types';

export interface MemoryLeakSpec {
  /** Six tanks, three in a row. */
  tanks: { name: string; level: number }[];
  /** Pipes with a joint in the middle, each between two neighbouring tanks. */
  joints: [from: number, to: number][];
  /** What has to be sealed. `after` is how many seals raise the pressure enough to crack it; 0 leaks from the start. */
  leaks: { joint: number; after: number }[];
}
/** Joints in the order they were sealed. */
export type MemoryLeakSolution = number[];

const PIPES: [number, number][] = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]];
const OTHERS = ['cache', 'undo', 'drafts', 'history', 'queue', 'sockets'];
const spoken = (field: string) => field.replace(/([A-Z])/g, ' $1').toLowerCase();

export const memory_leak: Puzzle<MemoryLeakSpec, MemoryLeakSolution> = {
  generate(rng, difficulty, words) {
    const n = names(rng, words);
    const tanks = shuffle(rng, [n.things, spoken(n.f), spoken(n.g), ...shuffle(rng, OTHERS).slice(0, 3)]);
    // Any one pipe can be left out without cutting the network in two.
    const joints = PIPES.toSpliced(int(rng, 0, PIPES.length), 1);
    const after = [[0, 0], [0, 0, 0], [0, 0, 1], [0, 0, 1, 2], [0, 0, 1, 2, 3]][difficulty - 1]!;
    const order = shuffle(rng, joints.map((_, i) => i));
    return {
      tanks: tanks.map((name) => ({ name, level: Math.round(float(rng, 0.45, 0.8) * 100) / 100 })),
      joints,
      leaks: after.map((a, i) => ({ joint: order[i]!, after: a })),
    };
  },
  solution: z.array(z.int()).check(z.maxLength(8)),
  /** Every leak sealed once, and none before the pressure had cracked it. */
  validate: ({ leaks }, order) =>
    order.length === leaks.length && leaks.every(({ joint, after }) => order.indexOf(joint) >= after),
  solve: ({ leaks }) => leaks.map((l) => l.joint),
  minMs: ({ leaks }, equipment) => 350 * (leaks.length - Math.min(EFFECTS.assist[equipment.refactor_tool]!, leaks.length - 1)),
  code({ tanks, leaks }, words) {
    const open = tanks.slice(0, Math.min(3, leaks.length)).map((t) => t.name.replace(/ (.)/g, (_, c: string) => c.toUpperCase()));
    const block = (tidy: boolean) => [
      `export function watch${words.things[0]!.toUpperCase()}${words.things.slice(1)}(refresh) {`,
      ...open.map((name) => `  const ${name} = subscribe('${name}', refresh);`),
      `  return () => {`,
      ...open.map((name) => (tidy ? `    ${name}.close();` : `    // TODO: close ${name}`)),
      `  };`,
      `}`,
    ];
    return { before: block(false), after: block(true) };
  },
};
