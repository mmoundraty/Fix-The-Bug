import * as z from 'zod/mini';
import { EFFECTS } from '../config/equipment';
import { type Rng, chance, pick, shuffle } from '../rng';
import type { EquipmentTiers, Puzzle } from './types';

export interface SecuritySpec {
  cols: number;
  rows: number;
  /** Cells without a lock, counted row by row. */
  gaps: number[];
  /** Neighbouring cells with a wall in between, lower one first. */
  walls: [number, number][];
  /** One line that works. The cable is attached where it begins. */
  route: number[];
  doors: string[];
}
/** The cells in the order in which the line passes them. */
export type SecuritySolution = number[];

type Field = Pick<SecuritySpec, 'cols' | 'rows' | 'gaps' | 'walls'>;
/** Whether the line can go straight from one cell to the other. */
export function joined({ cols, walls }: Field, a: number, b: number): boolean {
  const [low, high] = a < b ? [a, b] : [b, a];
  return (high - low === cols || (high - low === 1 && high % cols > 0)) && !walls.some(([c, d]) => c === low && d === high);
}
const around = (field: Field, cell: number) =>
  [cell - field.cols, cell - 1, cell + 1, cell + field.cols].filter((c) => c >= 0 && c < field.cols * field.rows && !field.gaps.includes(c) && joined(field, cell, c));

/** A random line through every cell. Starts as a plain zigzag whose ends are then tied to a neighbour over and over. */
function tangledLine(rng: Rng, field: Field): number[] {
  const { cols, rows } = field;
  let line = Array.from({ length: cols * rows }, (_, i) => (Math.floor(i / cols) % 2 ? i - (i % cols) + cols - 1 - (i % cols) : i));
  for (let i = 0; i < line.length * 5; i++) {
    if (chance(rng, 0.5)) line.reverse();
    const at = line.indexOf(pick(rng, around(field, line.at(-1)!)));
    line = [...line.slice(0, at + 1), ...line.slice(at + 1).reverse()];
  }
  return line;
}
const PLAYERS = 30;
/** How often someone gets through who only looks one step ahead. */
function luck(rng: Rng, field: Field, start: number, length: number): number {
  const near = Array.from({ length: field.cols * field.rows }, (_, c) => around(field, c));
  let wins = 0;
  for (let i = 0; i < PLAYERS; i++) {
    const seen = near.map((_, c) => c === start);
    let at = start;
    let steps = 1;
    for (; ; steps++) {
      // Dead ends first, otherwise wherever.
      let next = -1;
      let best = Infinity;
      for (const n of near[at]!) {
        if (seen[n]) continue;
        const rank = Math.min(2, near[n]!.filter((c) => !seen[c]).length) + rng();
        if (rank < best) [next, best] = [n, rank];
      }
      if (next < 0) break;
      seen[next] = true;
      at = next;
    }
    if (steps === length) wins++;
  }
  return wins / PLAYERS;
}

const COLS = [3, 4, 4, 5, 5];
const ROWS = [3, 3, 4, 4, 5];
const GAPS = [1, 1, 2, 2, 2];
const WALLS = [0, 2, 3, 4, 5];
/** Wanted luck. Low means planning ahead. */
const LUCK = [0.5, 0.35, 0.25, 0.15, 0.08];

function attempt(rng: Rng, level: number): Omit<SecuritySpec, 'doors'> {
  const field: Field = { cols: COLS[level]!, rows: ROWS[level]!, gaps: [], walls: [] };
  const line = tangledLine(rng, field);
  // Whatever is cut off the ends is where locks are missing.
  const cut = GAPS[level]!;
  const front = chance(rng, 0.5) ? Math.floor(cut / 2) : cut;
  const route = line.slice(front, line.length - (cut - front));
  field.gaps = line.filter((c) => !route.includes(c));
  const between = route.flatMap((a, i) => around(field, a).filter((b) => b > a && route[i + 1] !== b && route[i - 1] !== b).map((b): [number, number] => [a, b]));
  return { ...field, walls: shuffle(rng, between).slice(0, WALLS[level]), route };
}

/** How much of the line is already there. */
export const headStart = ({ route }: SecuritySpec, equipment: EquipmentTiers) => Math.min(1 + 2 * EFFECTS.assist[equipment.refactor_tool]!, Math.floor(route.length / 2));

export const security: Puzzle<SecuritySpec, SecuritySolution> = {
  generate(rng, difficulty, words) {
    let best = attempt(rng, difficulty - 1);
    let miss = Infinity;
    for (let i = 0; i < 12 && miss > 0.04; i++) {
      const field = attempt(rng, difficulty - 1);
      const off = Math.abs(luck(rng, field, field.route[0]!, field.route.length) - LUCK[difficulty - 1]!);
      if (off < miss) [best, miss] = [field, off];
    }
    // A few products have a word that is both. An object cannot have the same key twice.
    return { ...best, doors: shuffle(rng, [...new Set([...words.acts, ...words.fields])]).slice(0, 2 + difficulty) };
  },
  solution: z.array(z.int()).check(z.maxLength(25)),
  validate: (spec, line) =>
    line.length === spec.route.length && new Set(line).size === line.length && line.every((c, i) => spec.route.includes(c) && (i === 0 || joined(spec, line[i - 1]!, c))),
  solve: (spec) => spec.route,
  minMs: (spec, equipment) => 45 * (spec.route.length - headStart(spec, equipment)),
  code({ doors }) {
    const block = (state: string, asleep: boolean) => ['const doors = {', ...doors.map((d) => `  ${d}: '${state}',`), '};', `export const sleepWell = allLocked(doors); // ${asleep}`];
    return { before: block('open', false), after: block('locked', true) };
  },
};
