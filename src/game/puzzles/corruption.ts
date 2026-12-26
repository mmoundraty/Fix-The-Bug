import * as z from 'zod/mini';
import { FUNCTIONS, names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { createRng, float, shuffle } from '../rng';
import type { Puzzle } from './types';

/** Corruption is a grid of cells, three per line of code, so it scales with the font. */
export const CELLS_PER_LINE = 3;
/** Cells per character of code, horizontally. Lines are 1.6em high and characters 0.6em wide, which makes cells square. */
export const CELLS_PER_CHAR = 1.125;
/** Cell size in px at the editor's full font size (15px). Brush sizes in the config are measured against this. */
export const CELL_PX = 8;
/** Clean enough: the last few cells dissolve by themselves so nobody hunts for pixels. */
export const CLEAN_AT = 0.97;

export interface CorruptionSpec {
  lines: string[];
  cols: number;
  rows: number;
  /** Multiplies how much scrubbing each cell takes. */
  thickness: number;
  seed: number;
}
export interface CorruptionSolution {
  cleared: number;
}

/** Smooth value noise in 0..1. */
function noise(seed: number, cols: number, rows: number, scale: number): Float32Array {
  const rng = createRng(seed);
  const gw = Math.ceil(cols / scale) + 2;
  const gh = Math.ceil(rows / scale) + 2;
  const grid = Float32Array.from({ length: gw * gh }, rng);
  const out = new Float32Array(cols * rows);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < rows; y++) {
    const gy = Math.floor(y / scale);
    const ty = smooth(y / scale - gy);
    for (let x = 0; x < cols; x++) {
      const gx = Math.floor(x / scale);
      const tx = smooth(x / scale - gx);
      const at = (i: number, j: number) => grid[(gy + j) * gw + gx + i]!;
      const top = at(0, 0) + (at(1, 0) - at(0, 0)) * tx;
      const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * tx;
      out[y * cols + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/** Toughness of every cell; 0 means nothing is there. Ragged edges, thick clumps, a few pinholes. */
export function corruptionField({ cols, rows, thickness, seed }: CorruptionSpec): Float32Array {
  const large = noise(seed, cols, rows, 9);
  const small = noise(seed + 1, cols, rows, 3);
  const speck = createRng(seed + 2);
  const field = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const edge = Math.min(x, cols - 1 - x, (y + 0.5) * 2, (rows - 0.5 - y) * 2) / 5;
      const body = large[i]! * 0.65 + small[i]! * 0.35;
      const solid = body + Math.min(1, edge) * 0.55 - 0.5 - speck() * 0.12;
      if (solid > 0) field[i] = Math.min(1.15, 0.16 + solid * 1.3) * thickness;
    }
  }
  return field;
}

export const corruption: Puzzle<CorruptionSpec, CorruptionSolution> = {
  generate(rng, difficulty, words) {
    const want = [5, 6, 8, 10, 12][difficulty - 1]!;
    const lines: string[] = [];
    for (const make of shuffle(rng, FUNCTIONS)) {
      if (lines.length) lines.push('');
      lines.push(...make(names(rng, words)));
      if (lines.length >= want) break;
    }
    const longest = Math.max(...lines.map((l) => l.length));
    return {
      lines,
      cols: Math.ceil((longest + 3) * CELLS_PER_CHAR),
      rows: lines.length * CELLS_PER_LINE,
      thickness: [1, 1.3, 1.7, 2.2, 2.8][difficulty - 1]! * float(rng, 0.92, 1.08),
      seed: Math.floor(rng() * 2 ** 31),
    };
  },
  solution: z.object({ cleared: z.number().check(z.gte(0), z.lte(1)) }),
  validate: (_spec, { cleared }) => cleared >= CLEAN_AT,
  solve: () => ({ cleared: 1 }),
  minMs(spec, equipment) {
    const brush = EFFECTS.brush[equipment.scrubber]!;
    const cellsUnderBrush = (Math.PI * brush.radius ** 2) / CELL_PX ** 2;
    const toughness = corruptionField(spec).reduce((sum, hp) => sum + hp, 0);
    // A third of the theoretical best: special heads beat the plain brush, bots still cannot be instant.
    return Math.min(6000, Math.max(500, (toughness / (brush.power * cellsUnderBrush)) * 1000 * 0.33));
  },
  code: (spec) => ({ before: spec.lines, after: spec.lines }),
};
