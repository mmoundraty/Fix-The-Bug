import * as z from 'zod/mini';
import { names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { type Rng, int, pick, shuffle } from '../rng';
import type { Puzzle, Words } from './types';

export interface DuplicateSpec {
  /** Blocks of code from top to bottom. The first is the original; some of the others are exact copies of it. */
  slabs: string[][];
}
/** Which slabs were thrown away. */
export type DuplicateSolution = number[];

type Block = (n: ReturnType<typeof names>) => string[];
// Every line stays under 37 characters, so a slab is readable on the narrowest phone.
const TALL: Block[] = [
  (n) => [`if (${n.thing}.${n.f} > ${n.n + 9}) {`, `  ${n.act}(${n.thing});`, `}`],
  (n) => [`for (const x of ${n.things}) {`, `  total += x.${n.f} * ${n.n + 9};`, `}`],
  (n) => [`events.on('${n.act}', (x) => {`, `  save(x.${n.f}, ${n.n + 9});`, `});`],
  (n) => [`function ${n.act}${n.Thing}(x) {`, `  return x.${n.f} + ${n.n + 9};`, `}`],
  (n) => [`while (${n.things}.length > ${n.n + 9}) {`, `  ${n.act}(${n.things}.pop());`, `}`],
];
const FLAT: Block[] = [
  (n) => [`const ${n.thing} = ${n.things}[${n.n + 9}];`, `${n.act}(${n.thing}, '${n.f}');`],
  (n) => [`await ${n.act}(${n.things}, ${n.n + 9});`, `log('${n.act}', ${n.things}.length);`],
  (n) => [`if (count > ${n.n + 9}) ${n.act}(${n.things});`, `count = count + ${(n.n % 7) + 2};`],
  (n) => [`cache.set(id, ${n.thing}.${n.f});`, `cache.trim(${n.n + 9});`],
  (n) => [`const gap = a.${n.f} - ${n.n + 9};`, `show(gap, '${n.thing}');`],
  (n) => [`total += ${n.thing}.${n.f} * ${(n.n % 7) + 2};`, `show(total, '${n.things}');`],
];

type Twist = 'word' | 'number' | 'sign' | 'digit' | 'plural';
/** What may differ in a lookalike. Whole words at first, a single character at the end. */
const TWISTS: Twist[][] = [['word'], ['word', 'number'], ['number', 'sign'], ['sign', 'digit', 'plural'], ['sign', 'digit', 'plural']];
const FLIP: Record<string, string> = { '>': '<', '<': '>', '+': '-', '-': '+', '*': '/' };

function twist(rng: Rng, token: string, kind: Twist, words: Words): string | null {
  const others = (list: readonly string[]) => (list.includes(token) ? pick(rng, list.filter((w) => w !== token)) : null);
  switch (kind) {
    case 'word':
      return others(words.acts) ?? others(words.fields);
    case 'number':
      return /^\d\d$/.test(token) ? String(((Number(token) + int(rng, 21, 69) - 10) % 90) + 10) : null;
    case 'sign':
      return FLIP[token] ?? null;
    case 'digit': {
      if (!/^\d+$/.test(token)) return null;
      const at = int(rng, 0, token.length - 1);
      // 1..9, never the digit that was there and never a leading zero.
      const digit = ((Number(token[at]) - 1 + int(rng, 1, 8) + 9) % 9) + 1;
      return token.slice(0, at) + digit + token.slice(at + 1);
    }
    case 'plural':
      if (words.things !== `${words.thing}s`) return null;
      return token === words.thing ? words.things : token === words.things ? words.thing : null;
  }
}

/** Blocks that differ from `lines` in exactly one token, each in a place of its own as long as there are places. */
function lookalikes(rng: Rng, lines: string[], count: number, kinds: Twist[], words: Words): string[][] {
  const out: string[][] = [];
  const seen = new Set([lines.join('\n')]);
  while (out.length < count) {
    const places = lines.flatMap((text, line) => [...text.matchAll(/\w+|(?<!=)[<>+*-]/g)].map((m) => ({ line, col: m.index, token: m[0] })));
    for (const { line, col, token } of shuffle(rng, places)) {
      if (out.length === count) break;
      const swapped = shuffle(rng, kinds).map((kind) => twist(rng, token, kind, words)).find((t) => t && t !== token);
      if (!swapped) continue;
      const next = lines.with(line, lines[line]!.slice(0, col) + swapped + lines[line]!.slice(col + token.length));
      const key = next.join('\n');
      // Two identical lookalikes would be copies of each other, which is a different puzzle.
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(next);
    }
  }
  return out;
}

const same = (a: readonly string[], b: readonly string[]) => a.join('\n') === b.join('\n');
export const copiesIn = ({ slabs }: DuplicateSpec): number[] => slabs.flatMap((s, i) => (i > 0 && same(s, slabs[0]!) ? [i] : []));

/** Where a block departs from the original: whole words, because that is how people compare. */
export function difference(original: readonly string[], other: readonly string[]) {
  const line = other.findIndex((text, i) => text !== original[i]);
  const a = original[line];
  const b = other[line];
  if (a === undefined || b === undefined) return null;
  let head = 0;
  while (a[head] === b[head]) head++;
  let tail = 0;
  while (tail < Math.min(a.length, b.length) - head && a.at(-1 - tail) === b.at(-1 - tail)) tail++;
  while (head > 0 && /\w/.test(b[head - 1]!)) head--;
  while (tail > 0 && /\w/.test(b.at(-tail)!)) tail--;
  return { line, col: head, length: b.length - tail - head, was: a.length - tail - head };
}

export const duplicate: Puzzle<DuplicateSpec, DuplicateSolution> = {
  generate(rng, difficulty, words) {
    const total = [3, 4, 5, 5, 6][difficulty - 1]!;
    const copies = difficulty === 1 ? int(rng, 1, 2) : difficulty === 2 ? 2 : int(rng, 2, 3);
    const original = pick(rng, difficulty < 3 ? TALL : FLAT)(names(rng, words));
    const rest = [
      ...Array.from({ length: copies }, () => [...original]),
      ...lookalikes(rng, original, total - 1 - copies, TWISTS[difficulty - 1]!, words),
    ];
    return { slabs: [original, ...shuffle(rng, rest)] };
  },
  solution: z.array(z.number().check(z.int(), z.gte(1), z.lte(9))).check(z.maxLength(9)),
  validate(spec, solution) {
    const copies = copiesIn(spec);
    return solution.length === copies.length && copies.every((i) => solution.includes(i));
  },
  solve: copiesIn,
  minMs: (spec, equipment) => 300 * Math.max(1, copiesIn(spec).length - EFFECTS.assist[equipment.refactor_tool]!),
  code(spec) {
    const copies = copiesIn(spec);
    return { before: spec.slabs.flat(), after: spec.slabs.filter((_, i) => !copies.includes(i)).flat() };
  },
};
