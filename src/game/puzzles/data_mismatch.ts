import * as z from 'zod/mini';
import { EFFECTS } from '../config/equipment';
import { type Rng, chance, int, pick, shuffle } from '../rng';
import type { Puzzle, Words } from './types';

export const KINDS = ['number', 'text', 'date', 'yesNo'] as const;
export type Kind = (typeof KINDS)[number];

export interface DataMismatchSpec {
  /** Left to right. */
  columns: Kind[];
  /** The pile, as written in the code. Fills every column to the same height. */
  records: string[];
}
/** The column of every record. */
export type DataMismatchSolution = number[];

/** What a value is, judged only by how it is written: quotes make text, whatever is between them. */
export const kindOf = (value: string): Kind =>
  value[0] === "'" ? 'text' : /^\d{4}-\d\d-\d\d$/.test(value) ? 'date' : value === 'true' || value === 'false' ? 'yesNo' : 'number';

const day = (rng: Rng) => `${int(rng, 2024, 2027)}-${String(int(rng, 1, 12)).padStart(2, '0')}-${String(int(rng, 1, 28)).padStart(2, '0')}`;
const count = (rng: Rng) => String(chance(rng, 0.3) ? int(rng, 11, 98) * 10 : chance(rng, 0.25) ? int(rng, 1, 9) + 0.5 : int(rng, 2, 98));

/** Values that look as if they belonged next door. Only useful when that neighbour is on the table. */
const TRICKS: { is: Kind; near: Kind; make: (rng: Rng) => string }[] = [
  { is: 'text', near: 'number', make: (rng) => `'${int(rng, 2, 98)}'` },
  { is: 'text', near: 'yesNo', make: (rng) => (chance(rng, 0.5) ? "'true'" : "'false'") },
  { is: 'text', near: 'date', make: (rng) => `'${day(rng)}'` },
  { is: 'number', near: 'date', make: (rng) => String(int(rng, 2024, 2027)) },
  { is: 'number', near: 'yesNo', make: (rng) => String(int(rng, 0, 1)) },
];

const plain = (rng: Rng, kind: Kind, words: Words, row: number): string => {
  if (kind === 'text') return `'${pick(rng, [...words.acts, ...words.fields, words.thing])}'`;
  if (kind === 'date') return day(rng);
  return kind === 'yesNo' ? String(row % 2 === 0) : count(rng);
};

export const dataMismatchRows = ({ columns, records }: DataMismatchSpec) => records.length / columns.length;
const inColumn = ({ records }: DataMismatchSpec, kind: Kind) => records.filter((r) => kindOf(r) === kind);

export const data_mismatch: Puzzle<DataMismatchSpec, DataMismatchSolution> = {
  generate(rng, difficulty, words) {
    const [width, rows, tricks] = ([[2, 3, 0], [3, 2, 1], [3, 3, 2], [4, 2, 3], [4, 3, 4]] as const)[difficulty - 1]!;
    // Quotes are the heart of every trick, so from the second difficulty on there is always a text column.
    const rest = shuffle(rng, difficulty === 1 ? KINDS : KINDS.filter((k) => k !== 'text'));
    const columns = shuffle(rng, difficulty === 1 ? rest.slice(0, width) : ['text' as const, ...rest.slice(0, width - 1)]);
    const values = new Map<Kind, string[]>(columns.map((kind) => [kind, []]));
    let left = tricks;
    for (const { is, near, make } of shuffle(rng, TRICKS)) {
      const list = values.get(is);
      // Every column keeps at least one honest value to compare with.
      if (!left || !list || !values.has(near) || list.length >= rows - 1) continue;
      list.push(make(rng));
      left--;
    }
    const flip = int(rng, 0, 1);
    for (const [kind, list] of values) {
      while (list.length < rows) {
        const value = plain(rng, kind, words, list.length + flip);
        if (kind === 'yesNo' || !list.includes(value)) list.push(value);
      }
    }
    return { columns, records: shuffle(rng, [...values.values()].flat()) };
  },
  solution: z.array(z.number().check(z.int(), z.gte(0), z.lte(3))).check(z.maxLength(16)),
  validate: ({ columns, records }, solution) => solution.length === records.length && records.every((r, i) => columns[solution[i]!] === kindOf(r)),
  solve: ({ columns, records }) => records.map((r) => columns.indexOf(kindOf(r))),
  minMs: ({ records }, equipment) => 220 * (records.length - EFFECTS.assist[equipment.refactor_tool]!),
  code(spec, words) {
    const { columns } = spec;
    const rows = Array.from({ length: dataMismatchRows(spec) }, (_, row) => columns.map((kind) => inColumn(spec, kind)[row]!));
    const widths = columns.map((kind, c) => Math.max(kind.length, ...rows.map((r) => r[c]!.length)));
    const table = (lines: string[]) => [`const ${words.things} = table\``, ...lines, '`;'];
    const neat = (cells: readonly string[]) => `  ${cells.map((cell, c) => cell.padEnd(widths[c]!)).join(' | ')}`.trimEnd();
    return {
      // Everything sits in somebody else's column, and nothing lines up.
      before: table([`  ${columns.join(' | ')}`, ...rows.map((cells, r) => `  ${cells.map((_, c) => cells[(c + 1 + (r % (cells.length - 1))) % cells.length]).join(' | ')}`)]),
      after: table([neat(columns), ...rows.map(neat)]),
    };
  },
};
