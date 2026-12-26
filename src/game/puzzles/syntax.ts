import * as z from 'zod/mini';
import { functionBlock } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { pick, shuffle, weighted } from '../rng';
import type { Puzzle } from './types';

export interface SyntaxGap {
  line: number;
  /** Character index in the finished line. */
  col: number;
  char: string;
}
export interface SyntaxSpec {
  lines: string[];
  gaps: SyntaxGap[];
  /** Characters on offer, including decoys, in display order. */
  tray: string[];
}
export type SyntaxSolution = string[];

const WEIGHTS: Record<string, number> = { '(': 2, ')': 4, '{': 2, '}': 3, '[': 1, ']': 1, ';': 3, "'": 3 };
const POOL = Object.keys(WEIGHTS);

export const syntax: Puzzle<SyntaxSpec, SyntaxSolution> = {
  generate(rng, difficulty, words) {
    const lines = functionBlock(rng, words);
    const want = [1, 1, 2, 2, 3][difficulty - 1]!;
    const trayLength = [3, 4, 5, 6, 7][difficulty - 1]!;
    // One gap per line at most, so every hole has exactly one sensible answer.
    const byLine = lines.map((text, line) =>
      [...text].flatMap((char, col) => (WEIGHTS[char] ? [{ line, col, char }] : [])),
    );
    const gaps = shuffle(rng, byLine.filter((c) => c.length))
      .slice(0, want)
      .map((candidates) => weighted(rng, candidates.map((c) => [c, WEIGHTS[c.char]!] as const)))
      .sort((a, b) => a.line - b.line);
    const tray = gaps.map((g) => g.char);
    const decoys = shuffle(rng, POOL.filter((c) => !tray.includes(c)));
    while (tray.length < Math.max(trayLength, gaps.length + 2)) tray.push(decoys.pop() ?? pick(rng, POOL));
    return { lines, gaps, tray: shuffle(rng, tray) };
  },
  solution: z.array(z.string().check(z.maxLength(1))).check(z.maxLength(8)),
  validate: (spec, solution) => solution.length === spec.gaps.length && spec.gaps.every((g, i) => g.char === solution[i]),
  solve: (spec) => spec.gaps.map((g) => g.char),
  minMs: ({ gaps }, equipment) => 300 * Math.max(1, gaps.length - EFFECTS.assist[equipment.refactor_tool]!),
  code: (spec) => ({
    before: spec.lines.map((text, line) => {
      const gap = spec.gaps.find((g) => g.line === line);
      return gap ? text.slice(0, gap.col) + text.slice(gap.col + 1) : text;
    }),
    after: spec.lines,
  }),
};
