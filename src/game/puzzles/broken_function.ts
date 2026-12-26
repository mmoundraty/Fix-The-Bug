import * as z from 'zod/mini';
import { names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { chance, int, shuffle } from '../rng';
import type { Puzzle } from './types';

/** Every shape has a double that is easy to mistake for it. */
const PAIRS = [
  ['circle', 'octagon'],
  ['square', 'trapezoid'],
  ['triangle', 'wedge'],
  ['diamond', 'kite'],
  ['star', 'burst'],
  ['hexagon', 'pentagon'],
] as const;
export type Shape = (typeof PAIRS)[number][number];

export interface BrokenFunctionSpec {
  /** Functions on the left. Their outputs are listed in order, `split` says how many belong to the first one. */
  sources: string[];
  split: number;
  /** The function on the right that is missing its inputs. */
  target: string;
  /** Shapes are unique on this side. `color` is an index into the palette. */
  outputs: { name: string; shape: Shape; color: number }[];
  /** Sockets from top to bottom. One without a matching output is a decoy. */
  inputs: { shape: Shape; color: number }[];
  /** The sockets have lost their paint, so only the shape tells them apart. */
  worn: boolean;
  result: { value: number; unit: string };
}
/** For each output, the socket its cable ends in. */
export type BrokenFunctionSolution = number[];

const SPARE_NAMES = ['id', 'owner', 'version', 'locale', 'limit'];

export const broken_function: Puzzle<BrokenFunctionSpec, BrokenFunctionSolution> = {
  generate(rng, difficulty, words) {
    const n = names(rng, words);
    const count = [3, 4, 5, 5, 6][difficulty - 1]!;
    const doubles = [0, 0, 1, 1, 2][difficulty - 1]!;
    const families = shuffle(rng, PAIRS);
    const shapes: Shape[] = families.slice(0, doubles).flatMap(([a, b]) => [a, b]);
    const singles = families.slice(doubles, doubles + count - shapes.length);
    shapes.push(...singles.map(([a, b]) => (difficulty > 2 && chance(rng, 0.3) ? b : a)));
    const ports = shuffle(rng, shapes).map((shape, color) => ({ shape, color }));
    const fields = [...shuffle(rng, words.fields), ...shuffle(rng, SPARE_NAMES.filter((s) => !words.fields.includes(s)))];

    const sockets = [...ports];
    if (difficulty >= 4) {
      // The spare socket looks like one of the real ones.
      const [a, b] = singles[0]!;
      sockets.push({ shape: shapes.includes(a) ? b : a, color: count });
    }
    // Cables should cross: at most one runs straight across.
    let inputs = shuffle(rng, sockets);
    while (ports.filter((p, i) => inputs[i]!.shape === p.shape).length > 1) inputs = shuffle(rng, sockets);

    return {
      sources: shuffle(rng, ['read', 'find', 'parse', 'lookup'].filter((s) => s !== n.act)).slice(0, count > 3 ? 2 : 1),
      split: count > 3 ? Math.ceil(count / 2) : count,
      target: n.act,
      outputs: ports.map((p, i) => ({ ...p, name: fields[i]! })),
      inputs,
      worn: difficulty > 2,
      result: { value: int(rng, 2, 99), unit: words.things },
    };
  },
  solution: z.array(z.int()).check(z.maxLength(8)),
  validate: ({ outputs, inputs }, solution) =>
    solution.length === outputs.length && outputs.every((o, i) => inputs[solution[i]!]?.shape === o.shape),
  solve: ({ outputs, inputs }) => outputs.map((o) => inputs.findIndex((s) => s.shape === o.shape)),
  minMs: ({ outputs }, equipment) => 250 * (outputs.length - Math.min(EFFECTS.assist[equipment.refactor_tool]!, outputs.length - 1)),
  code({ sources, split, target, outputs, inputs, result }) {
    const reads = sources.map((name, b) => `  const { ${outputs.filter((_, i) => i < split === !b).map((o) => o.name).join(', ')} } = ${name}(id);`);
    const args = inputs.flatMap((s) => outputs.find((o) => o.shape === s.shape)?.name ?? []);
    const block = (list: string[]) => [
      `export function ${target}By(id: string) {`,
      ...reads,
      `  return ${target}(`,
      ...[list.slice(0, 3), list.slice(3)].filter((row) => row.length).map((row) => `    ${row.join(', ')},`),
      `  ); // ${result.unit}`,
      `}`,
    ];
    return { before: block(args.map(() => 'undefined')), after: block(args) };
  },
};
