import * as z from 'zod/mini';
import { names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { type Rng, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

/** What a cartridge can do to the product, and the settings it comes in. The machine always works in this order. */
export const PARTS = {
  shape: ['mug', 'glass', 'jar', 'bowl'],
  stretch: ['tall', 'wide', 'small'],
  paint: ['coral', 'sky', 'lemon', 'mint', 'grape'],
  band: ['single', 'double', 'zigzag'],
  print: ['star', 'sparkle', 'heart', 'flame', 'bolt'],
  top: ['lid', 'dome', 'straw', 'flag'],
} as const;
export type PartKind = keyof typeof PARTS;
const KINDS = Object.keys(PARTS) as PartKind[];
/** Easily mistaken for each other. */
const NEAR: Record<string, string> = {
  mug: 'jar', jar: 'mug', glass: 'jar', bowl: 'mug', coral: 'lemon', lemon: 'coral', sky: 'grape', grape: 'sky', mint: 'sky',
  single: 'double', double: 'single', zigzag: 'double', star: 'sparkle', sparkle: 'star', heart: 'flame', flame: 'heart', bolt: 'flame',
  lid: 'dome', dome: 'lid', straw: 'flag', flag: 'straw', tall: 'wide', wide: 'small', small: 'tall',
};

export interface Part {
  kind: PartKind;
  value: string;
}
export interface RuntimeSpec {
  /** Every cartridge there is. Its place in this list is its id. */
  parts: Part[];
  /** What was ordered: what each step of the machine has to do. */
  order: Part[];
  /** Ids of the cartridges in the machine, first step first, and of those in the tray. */
  machine: number[];
  tray: number[];
}
/** The id of the cartridge in each step. */
export type RuntimeSolution = number[];

export const does = (part: Part | undefined, want: Part) => part?.kind === want.kind && part.value === want.value;
/** The steps that do the wrong thing. */
export const faults = ({ parts, order }: RuntimeSpec, machine: readonly number[]) => order.flatMap((want, i) => (does(parts[machine[i]!], want) ? [] : [i]));

const other = (rng: Rng, kind: PartKind, not: readonly string[]): Part => ({ kind, value: pick(rng, (PARTS[kind] as readonly string[]).filter((v) => !not.includes(v))) });

export const runtime: Puzzle<RuntimeSpec, RuntimeSolution> = {
  generate(rng, difficulty) {
    const steps = [3, 4, 5, 5, 6][difficulty - 1]!;
    const extras = shuffle(rng, KINDS.filter((k) => k !== 'shape' && k !== 'paint')).slice(0, steps - 2);
    const kinds = KINDS.filter((k) => k === 'shape' || k === 'paint' || extras.includes(k));
    const order = kinds.map((kind): Part => ({ kind, value: pick(rng, PARTS[kind] as readonly string[]) }));
    const broken = shuffle(rng, order.map((_, i) => i)).slice(0, difficulty < 3 ? 1 : 2);

    const inside = order.map((want, i): Part => {
      if (!broken.includes(i)) return want;
      return difficulty < 4 ? other(rng, want.kind, [want.value]) : { kind: want.kind, value: NEAR[want.value]! };
    });
    const spares = broken.map((i) => order[i]!);
    // Beside every right cartridge lies one that does the same job, but not quite as ordered.
    for (const i of broken) spares.push(other(rng, order[i]!.kind, [order[i]!.value, inside[i]!.value]));
    // The rest is for steps that work already, or, later on, one more lookalike.
    for (const size = [3, 4, 4, 5, 5][difficulty - 1]!; spares.length < size; ) {
      const want = pick(rng, order.filter((_, i) => difficulty > 3 || !broken.includes(i)));
      const taken = [...inside, ...spares].filter((p) => p.kind === want.kind).map((p) => p.value);
      const extra = (PARTS[want.kind] as readonly string[]).some((v) => v !== want.value && !taken.includes(v)) ? other(rng, want.kind, [want.value, ...taken]) : null;
      if (extra) spares.push(extra);
    }
    const parts = shuffle(rng, [...inside, ...spares].map((_, i) => i));
    const all = [...inside, ...spares];
    const id = (i: number) => parts.indexOf(i);
    return {
      parts: parts.map((i) => all[i]!),
      order,
      machine: inside.map((_, i) => id(i)),
      tray: shuffle(rng, spares.map((_, k) => id(inside.length + k))),
    };
  },
  solution: z.array(z.int()).check(z.maxLength(8)),
  validate: (spec, ids) => ids.length === spec.order.length && new Set(ids).size === ids.length && faults(spec, ids).length === 0,
  solve: ({ parts, order, machine, tray }) => order.map((want, i) => (does(parts[machine[i]!], want) ? machine[i]! : tray.find((id) => does(parts[id], want))!)),
  minMs(spec, equipment) {
    const wrong = faults(spec, spec.machine).length;
    return 300 * (wrong - Math.min(EFFECTS.assist[equipment.refactor_tool]!, wrong - 1));
  },
  code({ parts, order, machine }, words) {
    const { Thing } = names(() => 0, words);
    const block = (steps: Part[]) => [`export const make${Thing} = () => blank()`, ...steps.map(({ kind, value }) => `  .${kind}('${value}')`), `  .ship();`];
    return { before: block(machine.map((id) => parts[id]!)), after: block(order) };
  },
};
