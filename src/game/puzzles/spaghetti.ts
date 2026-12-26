import * as z from 'zod/mini';
import { names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { type Rng, float, pick, shuffle } from '../rng';
import type { Puzzle } from './types';

/** Knots live on this board in whole units. Screens stretch it to fit, which never changes what crosses what. */
export const BOARD = { width: 640, height: 480 };
/** Knots closer together than this sit on top of each other. */
const KNOT_GAP = 48;
/** A strand closer than this to a knot it does not belong to runs through it. */
const STRAND_GAP = 23;
/** Room between the outermost knots and the edge. */
const MARGIN = 58;

export type Spot = [x: number, y: number];
export type Strand = [a: number, b: number];
export interface SpaghettiSpec {
  /** Where every knot starts. */
  start: Spot[];
  strands: Strand[];
  /** A layout in which nothing crosses. */
  tidy: Spot[];
  /** Functions tied up in it, and the condition in the middle. */
  names: { thing: string; type: string; field: string; acts: [string, string, string] };
}
/** Where every knot ended up. */
export type SpaghettiSolution = Spot[];

const side = (a: Spot, b: Spot, p: Spot) => Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
const crosses = (a: Spot, b: Spot, c: Spot, d: Spot) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
function distanceToStrand([px, py]: Spot, [ax, ay]: Spot, [bx, by]: Spot): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** One place that needs sorting out: the strands caught in it, and the knots that could free it as bits. */
interface Tangle {
  strands: number[];
  knots: number;
}
function tangles(strands: readonly Strand[], at: readonly Spot[]): Tangle[] {
  const out: Tangle[] = [];
  strands.forEach(([a, b], s) => {
    const ends = (1 << a) | (1 << b);
    for (let t = s + 1; t < strands.length; t++) {
      const [c, d] = strands[t]!;
      // Strands that share a knot meet there; that is not a crossing.
      if (a !== c && a !== d && b !== c && b !== d && crosses(at[a]!, at[b]!, at[c]!, at[d]!)) out.push({ strands: [s, t], knots: ends | (1 << c) | (1 << d) });
    }
    at.forEach((p, k) => {
      if (k !== a && k !== b && distanceToStrand(p, at[a]!, at[b]!) < STRAND_GAP) out.push({ strands: [s], knots: ends | (1 << k) });
    });
  });
  for (let k = 0; k < at.length; k++)
    for (let j = k + 1; j < at.length; j++)
      if (Math.hypot(at[k]![0] - at[j]![0], at[k]![1] - at[j]![1]) < KNOT_GAP)
        out.push({ strands: strands.flatMap((s, i) => (s.includes(k) || s.includes(j) ? [i] : [])), knots: (1 << k) | (1 << j) });
  return out;
}
/** Which strands are caught, and in how many places. */
export function inspect(strands: readonly Strand[], at: readonly Spot[]): { tangled: boolean[]; crossings: number } {
  const found = tangles(strands, at);
  const tangled = strands.map(() => false);
  for (const t of found) for (const s of t.strands) tangled[s] = true;
  return { tangled, crossings: found.length };
}
/** Whether moving this many knots could possibly be enough: every tangle has to lose at least one of its knots. */
const couldDo = (found: readonly Tangle[], moves: number): boolean =>
  found.length === 0 || (moves > 0 && Array.from({ length: 12 }, (_, k) => 1 << k).some((k) => found[0]!.knots & k && couldDo(found.filter((t) => !(t.knots & k)), moves - 1)));

/** Knots per row of the tidy layout. */
const ROWS: Record<number, readonly (readonly number[])[]> = {
  5: [[2, 1, 2], [1, 2, 2], [2, 3]],
  6: [[2, 2, 2], [1, 2, 3], [3, 3], [2, 3, 1]],
  7: [[2, 3, 2], [3, 1, 3], [3, 4]],
  8: [[3, 2, 3], [2, 4, 2], [4, 4], [2, 3, 3]],
  9: [[3, 3, 3], [2, 3, 4], [4, 1, 4], [2, 5, 2]],
};
function tidyLayout(rng: Rng, count: number): Spot[] {
  const rows = pick(rng, ROWS[count]!);
  const widest = Math.max(...rows);
  const stepX = (BOARD.width - MARGIN * 2) / Math.max(2, widest - 0.5);
  const stepY = Math.min(170, (BOARD.height - MARGIN * 2) / (rows.length - 1));
  return rows.flatMap((n, r) =>
    Array.from({ length: n }, (_, i): Spot => [
      Math.round(BOARD.width / 2 + (i - (n - 1) / 2) * stepX * (n < widest - 1 ? 1.25 : 1)),
      Math.round(BOARD.height / 2 + (r - (rows.length - 1) / 2) * stepY),
    ]),
  );
}

/** Joins neighbours without crossing anything, then thins the net out while it stays in one piece. */
function weave(rng: Rng, at: readonly Spot[], count: number): Strand[] {
  const all = at.flatMap((_, a) => at.slice(a + 1).map((_, i): Strand => [a, a + 1 + i]));
  const length = ([a, b]: Strand) => Math.hypot(at[a]![0] - at[b]![0], at[a]![1] - at[b]![1]);
  let net: Strand[] = [];
  for (const strand of all.sort((s, t) => length(s) - length(t))) if (inspect([...net, strand], at).crossings === 0) net.push(strand);
  for (const strand of shuffle(rng, net)) {
    if (net.length <= count) break;
    const rest = net.filter((s) => s !== strand);
    const degree = (k: number) => rest.filter((s) => s.includes(k)).length;
    const seen = new Set([0]);
    for (const k of seen) for (const s of rest) if (s.includes(k)) s.forEach((other) => seen.add(other));
    if (strand.every((k) => degree(k) >= 2) && seen.size === at.length) net = rest;
  }
  return shuffle(rng, net);
}

/** Loose random spots with elbow room. */
function scatter(rng: Rng, count: number): Spot[] {
  const at: Spot[] = [];
  for (let gap = 125; at.length < count; gap *= 0.995) {
    const p: Spot = [Math.round(float(rng, MARGIN, BOARD.width - MARGIN)), Math.round(float(rng, MARGIN, BOARD.height - MARGIN))];
    if (at.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > gap)) at.push(p);
  }
  return at;
}

export const spaghetti: Puzzle<SpaghettiSpec, SpaghettiSolution> = {
  generate(rng, difficulty, words) {
    const count = 4 + difficulty;
    const moves = [2, 2, 3, 3, 4][difficulty - 1]!;
    const tidy = tidyLayout(rng, count);
    const strands = weave(rng, tidy, [7, 9, 10, 12, 13][difficulty - 1]!);
    // A start that looks messy but comes apart in one drag is no fun, so keep looking for a properly tied one.
    let start = scatter(rng, count);
    let best = 0;
    for (let tries = 0; tries < 60 && best < 1; tries++) {
      const other = scatter(rng, count);
      const found = tangles(strands, other);
      const score = (couldDo(found, moves - 1) ? 0 : 0.5) + Math.min(0.5, found.length / (moves * 6));
      if (score > best) [start, best] = [other, score];
    }
    const n = names(rng, words);
    const third = words.acts.find((a) => a !== n.act && a !== n.act2)!;
    return { start, strands, tidy, names: { thing: n.thing, type: n.Thing, field: n.f, acts: [n.act, n.act2, third] } };
  },
  solution: z.array(z.tuple([z.int(), z.int()])).check(z.maxLength(16)),
  validate: ({ start, strands }, at) =>
    at.length === start.length && at.every(([x, y]) => x >= 0 && y >= 0 && x <= BOARD.width && y <= BOARD.height) && inspect(strands, at).crossings === 0,
  solve: (spec) => spec.tidy,
  // Nobody untangles a net without moving about half of it.
  minMs: ({ start }, equipment) => 350 * Math.max(1, Math.floor(start.length / 2) - EFFECTS.assist[equipment.refactor_tool]!),
  code({ names: { thing, type, field, acts: [a, b, c] } }) {
    const head = `export function handle${type}(${thing}: ${type}) {`;
    return {
      before: [
        head,
        `  ${a}(${thing}, () => ${b}(${thing}, () => {`,
        `    if (${thing}.${field}) ${c}(${thing}, () => {`,
        `      ${a}(${thing}, () => ${c}(${thing}));`,
        `    });`,
        `  }));`,
        `}`,
      ],
      after: [head, `  ${a}(${thing});`, `  if (${thing}.${field}) ${c}(${thing});`, `  ${b}(${thing});`, `}`],
    };
  },
};
