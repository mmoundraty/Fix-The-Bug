import * as z from 'zod/mini';
import { cap } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { chance, int, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

type Part = 'start' | 'test' | 'limit' | 'step';
export interface LoopRing {
  /** The piece of the loop's condition this ring controls. */
  part: Part;
  /** How many notches past the exit its gap is when the ring stands at notch 0. */
  gap: number;
  /** The notch it is found at. */
  at: number;
  /** What the code says when the gap is 1, 2, 3... notches past the exit. */
  wrong: string[];
}
/** Turning `from` drags `to` along, the same way or against it. Turning `to` leaves `from` alone. */
export interface LoopLink {
  from: number;
  to: number;
  dir: 1 | -1;
}
export interface InfiniteLoopSpec {
  notches: number;
  /** From the inside out. */
  rings: LoopRing[];
  links: LoopLink[];
  /** The sane number of laps. */
  limit: number;
  act: string;
}
/** The notch each ring ends at. */
export type InfiniteLoopSolution = number[];

const PARTS: Record<number, Part[]> = { 2: ['limit', 'step'], 3: ['start', 'limit', 'step'], 4: ['start', 'test', 'limit', 'step'] };
/** Every one of these keeps the loop from ending where it should. */
const WRONG: Record<Part, string[]> = {
  start: ['-1e99', '-Infinity', 'NaN', '-9e15', '-9e99'],
  test: ['!==', '>=', '!=', '<=', '>', '=='],
  limit: ['Infinity', 'i + 1', '1e99', '1 / 0', '9e15', '2 ** 99'],
  step: ['i--', 'i += 0', 'i *= 1', 'i = 0', 'i', 'i -= 1'],
};

const mod = (a: number, n: number) => ((a % n) + n) % n;

type Dial = Pick<InfiniteLoopSpec, 'rings' | 'links' | 'notches'>;
/** How many notches a ring's gap is past the exit. 0 lets the ball through. */
export const away = ({ rings, notches }: Dial, ring: number, notch: number) => mod(rings[ring]!.gap + notch, notches);

/** Turns one ring and everything it drags along. */
export function turn(dial: Dial, at: readonly number[], ring: number, by: number): number[] {
  return dial.links.reduce(
    (all, link) => (link.from === ring ? turn(dial, all, link.to, by * link.dir) : all),
    at.with(ring, at[ring]! + by),
  );
}

/** Rings that drag others come first: solved in this order, nothing comes undone. */
export function inOrder({ rings, links }: Dial): number[] {
  const rank = (i: number): number => Math.max(0, ...links.filter((l) => l.to === i).map((l) => rank(l.from) + 1));
  return rings.map((_, i) => i).sort((a, b) => rank(a) - rank(b));
}

/** What the loop says with the rings at these notches. */
export function condition(spec: InfiniteLoopSpec, at: readonly number[]): Record<Part, string> {
  const says: Record<Part, string> = { start: '0', test: '<', limit: String(spec.limit), step: 'i++' };
  spec.rings.forEach(({ part, wrong }, i) => {
    const d = away(spec, i, at[i]!);
    if (d) says[part] = wrong[(d - 1) % wrong.length]!;
  });
  return says;
}

/** Does every ring need a hand of its own, or do some fall into place while others are turned? */
function everyRingMatters(dial: Dial): boolean {
  let at = dial.rings.map((r) => r.at);
  return inOrder(dial).every((i) => {
    const need = away(dial, i, at[i]!);
    at = turn(dial, at, i, -need);
    return need !== 0;
  });
}

const home = ({ rings, notches }: Dial) => rings.map((r) => mod(-r.gap, notches));

export const infinite_loop: Puzzle<InfiniteLoopSpec, InfiniteLoopSolution> = {
  generate(rng, difficulty, words) {
    const notches = [8, 8, 10, 10, 12][difficulty - 1]!;
    const parts = PARTS[[2, 3, 3, 4, 4][difficulty - 1]!]!;
    // Neighbours only, so the clamp between two rings can be seen. On a chain, any choice of directions stays solvable.
    const links = shuffle(rng, parts.slice(1).map((_, i) => i))
      .slice(0, [0, 0, 1, 1, 2][difficulty - 1])
      .map((i, k): LoopLink => ({ ...(chance(rng, 0.5) ? { from: i, to: i + 1 } : { from: i + 1, to: i }), dir: k ? -1 : 1 }));
    let dial: Dial;
    do {
      // At least two notches from the exit, and never two rings at the same spot: that would look half done.
      const starts = shuffle(rng, Array.from({ length: notches - 3 }, (_, k) => k + 2));
      const rings = parts.map((part, i): LoopRing => {
        const gap = int(rng, 1, notches - 1);
        const wrong = shuffle(rng, WRONG[part]);
        if (part === 'limit') {
          // The bug everybody knows starts out saying Infinity.
          const first = (starts[i]! - 1) % wrong.length;
          const famous = wrong.indexOf('Infinity');
          [wrong[first], wrong[famous]] = [wrong[famous]!, wrong[first]!];
        }
        return { part, gap, at: mod(starts[i]! - gap, notches), wrong };
      });
      dial = { notches, rings, links };
    } while (!everyRingMatters(dial));
    return { ...dial, limit: int(rng, 3, 12), act: pick(rng, words.acts) };
  },
  solution: z.array(z.int()).check(z.maxLength(4)),
  validate: (spec, solution) => solution.length === spec.rings.length && solution.every((notch, i) => away(spec, i, notch) === 0),
  solve: home,
  minMs: ({ rings }, equipment) => 220 * (rings.length - Math.min(EFFECTS.assist[equipment.refactor_tool]!, rings.length - 1)),
  code(spec, words) {
    const block = (at: readonly number[]) => {
      const { start, test, limit, step } = condition(spec, at);
      return [
        `export function ${spec.act}All(${words.things}: ${cap(words.thing)}[]) {`,
        `  let laps = 0;`,
        `  for (let i = ${start}; i ${test} ${limit}; ${step}) {`,
        `    ${spec.act}(${words.things}[i]);`,
        `    laps += 1;`,
        `  }`,
        `  return laps;`,
        `}`,
      ];
    };
    return { before: block(spec.rings.map((r) => r.at)), after: block(home(spec)) };
  },
};
