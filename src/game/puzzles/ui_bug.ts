import * as z from 'zod/mini';
import { cap, names } from '../code/snippets';
import { EFFECTS } from '../config/equipment';
import { type Rng, float, int, pick, shuffle } from '../rng';
import type { Puzzle, Words } from './types';

/** Screens are laid out in cells, so the same screen is a phone when the bench is narrow and a window when it is wide. */
export const GRID = { cols: 12, rows: 10 };
export const PAINTS = ['mint', 'coral', 'sky', 'lemon', 'grape'] as const;
export type UiKind = 'header' | 'photo' | 'price' | 'button' | 'stars' | 'tabs' | 'stat' | 'dial' | 'chart' | 'list' | 'avatar' | 'name' | 'bubble' | 'field';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface UiPiece {
  kind: UiKind;
  label: string;
  /** The slot it belongs in. */
  home: number;
  /** Index into PAINTS, or null for white pieces. */
  paint: number | null;
  /** How far it has slid from home, in cells, and how crooked it lies. Null: it never moved. */
  slip: { dx: number; dy: number; turn: number } | null;
  /** The paints it goes through when tapped, starting with the wrong one it wears now. Null: its colour is fine. */
  coats: number[] | null;
}
export interface UiBugSpec {
  pieces: UiPiece[];
  /** One per piece, in no particular order. No two have the same size, so each fits exactly one piece. */
  slots: Box[];
  /** The button that works again at the end, and the number it changes. */
  hero: number;
  count: number;
}
export interface UiBugSolution {
  /** For each piece, the slot it lies in. */
  slots: number[];
  /** For each piece, its paint. -1 for white. */
  paints: number[];
}

/** a: the brand, b: the thing to press, c: the accent. */
type Role = 'a' | 'b' | 'c' | null;
type Row = [kind: UiKind, x: number, y: number, w: number, h: number, label: string, role: Role];
interface Screen {
  rows: Row[];
  /** Two pieces that are easily mistaken for each other, but not equally large. */
  twins: [number, number];
  hero: number;
}
const spoken = (field: string) => field.replace(/([A-Z])/g, ' $1').toLowerCase();

const SCREENS: ((n: ReturnType<typeof names>) => Screen)[] = [
  // A shop
  (n) => ({
    rows: [
      ['header', 0, 0, 12, 1.4, n.Things, 'a'],
      ['photo', 0, 1.7, 7.2, 5, n.thing, null],
      ['price', 7.5, 1.7, 4.5, 2.9, `$${n.n * 2 + 3}`, 'c'],
      ['stars', 7.5, 4.9, 4.5, 1.8, '', null],
      ['button', 0, 7, 7.2, 1.5, n.Act, 'b'],
      ['button', 7.5, 7, 4.5, 1.5, cap(n.act2), 'a'],
      ['tabs', 0, 8.8, 12, 1.2, '', null],
    ],
    twins: [4, 5],
    hero: 4,
  }),
  // A dashboard
  (n) => ({
    rows: [
      ['header', 0, 0, 12, 1.4, n.Things, 'a'],
      ['stat', 0, 1.7, 5.2, 2.5, spoken(n.f), 'c'],
      ['stat', 5.5, 1.7, 3.4, 2.5, spoken(n.g), 'a'],
      ['dial', 9.2, 1.7, 2.8, 2.5, '', null],
      ['chart', 0, 4.5, 7.4, 3.6, spoken(n.f), null],
      ['list', 7.7, 4.5, 4.3, 5.5, n.Thing, null],
      ['button', 0, 8.4, 7.4, 1.6, n.Act, 'b'],
    ],
    twins: [1, 2],
    hero: 6,
  }),
  // A profile
  (n) => ({
    rows: [
      ['header', 0, 0, 12, 1.4, n.Things, 'a'],
      ['avatar', 0, 1.7, 2.8, 2.3, '', 'c'],
      ['name', 3.1, 1.7, 5.4, 2.3, n.Thing, null],
      ['stat', 8.8, 1.7, 3.2, 2.3, spoken(n.f), 'a'],
      ['photo', 0, 4.3, 7.6, 3.8, n.thing, null],
      ['photo', 7.9, 4.3, 4.1, 3.8, n.thing, null],
      ['stars', 0, 8.4, 4.9, 1.6, '', null],
      ['button', 5.2, 8.4, 6.8, 1.6, n.Act, 'b'],
    ],
    twins: [4, 5],
    hero: 7,
  }),
  // A chat
  (n) => ({
    rows: [
      ['header', 0, 0, 12, 1.4, n.Things, 'a'],
      ['avatar', 0, 1.7, 2.2, 2, '', 'c'],
      ['bubble', 2.5, 1.7, 7.2, 2, `Where is my ${n.thing}?`, null],
      ['bubble', 6.6, 4, 5.4, 2, 'On its way.', 'c'],
      ['photo', 0, 4, 6.3, 4.2, n.thing, null],
      ['stat', 6.6, 6.3, 5.4, 1.9, spoken(n.f), 'a'],
      ['field', 0, 8.5, 8.4, 1.5, `Any ${n.things}?`, null],
      ['button', 8.7, 8.5, 3.3, 1.5, 'Send', 'b'],
    ],
    twins: [2, 3],
    hero: 7,
  }),
];

/** A cell in px on the narrowest screen, where room to move is tightest. */
const CELL = { w: 30, h: 35 };
const away = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) * CELL.w, (a.y - b.y) * CELL.h);
const middle = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Somewhere on the screen that is clearly not home and does not bury another loose piece. */
function stray(rng: Rng, box: Box, taken: { x: number; y: number }[]) {
  const home = middle(box);
  let best = home;
  let most = -1;
  for (let tries = 0; tries < 30; tries++) {
    const at = {
      x: float(rng, box.w / 2 - 0.3, GRID.cols + 0.3 - box.w / 2),
      y: float(rng, box.h / 2 + 0.3, GRID.rows - box.h / 2),
    };
    const free = Math.min(away(at, home) / 70, ...taken.map((t) => away(at, t) / 74));
    if (free > most) [best, most] = [at, free];
    if (most >= 1) break;
  }
  return best;
}

export type UiJob = { piece: number; what: 'slip' | 'coats' };
/** Everything there is to do, in the order the refactoring tool helps out. */
export const jobs = ({ pieces }: UiBugSpec): UiJob[] =>
  pieces.flatMap((p, piece) => (['slip', 'coats'] as const).flatMap((what) => (p[what] ? [{ piece, what }] : [])));

export const ui_bug: Puzzle<UiBugSpec, UiBugSolution> = {
  generate(rng, difficulty, words: Words) {
    const n = names(rng, words);
    const { rows, twins, hero } = pick(rng, SCREENS)(n);
    const looseCount = [2, 3, 3, 4, 5][difficulty - 1]!;
    const wrongCount = [1, 1, 2, 2, 2][difficulty - 1]!;
    const swapped: number[] = difficulty >= 4 ? twins : [];
    // Bars as wide as the screen have nowhere to slide.
    const loose = [...swapped, ...shuffle(rng, rows.flatMap(([, , , w], i) => (w < 9 && !twins.includes(i) ? [i] : []))), ...shuffle(rng, difficulty >= 4 ? [] : twins)].slice(0, looseCount);
    const solid = rows.flatMap(([, , , , , , role], i) => (role ? [i] : []));
    // Later on a piece may be in the wrong place and the wrong colour at once.
    const wrong = shuffle(rng, solid)
      .sort((a, b) => (difficulty < 4 ? Number(loose.includes(a)) - Number(loose.includes(b)) : 0))
      .slice(0, wrongCount);

    const [a, b, c] = shuffle(rng, PAINTS.map((_, i) => i)) as [number, number, number];
    const paints = { a, b, c };
    const slots = shuffle(rng, rows.map((_, i) => i));
    const boxes = rows.map(([, x, y, w, h]): Box => ({ x, y, w, h }));
    // Strays keep clear of the swapped pair and of anything that has to be tapped.
    const taken = [
      ...swapped.map((_, k) => middle(boxes[twins[1 - k]!]!)),
      ...wrong.filter((i) => !loose.includes(i)).map((i) => middle(boxes[i]!)),
    ];
    const pieces = rows.map(([kind, , , , , label, role], i): UiPiece => {
      const box = boxes[i]!;
      const paint = role && paints[role];
      let slip: UiPiece['slip'] = null;
      if (loose.includes(i)) {
        const twin = swapped.indexOf(i);
        const at = twin >= 0 ? taken[twin]! : stray(rng, box, taken);
        if (twin < 0) taken.push(at);
        const home = middle(box);
        const round = (v: number) => Math.round(v * 100) / 100;
        const lean = float(rng, 2.5, 8) * (rng() < 0.5 ? -1 : 1);
        slip = { dx: round(at.x - home.x), dy: round(at.y - home.y), turn: round(twin >= 0 ? lean / 3 : lean) };
      }
      let coats: number[] | null = null;
      if (wrong.includes(i)) {
        const others = shuffle(rng, PAINTS.map((_, k) => k).filter((k) => k !== paint));
        const list = others.slice(0, difficulty < 3 ? 2 : 3);
        coats = list.toSpliced(int(rng, 1, list.length), 0, paint!);
      }
      return { kind, label, home: slots.indexOf(i), paint, slip, coats };
    });
    return { pieces, slots: slots.map((i) => boxes[i]!), hero, count: n.n };
  },
  solution: z.object({
    slots: z.array(z.int()).check(z.maxLength(10)),
    paints: z.array(z.int()).check(z.maxLength(10)),
  }),
  validate: ({ pieces }, { slots, paints }) =>
    slots.length === pieces.length &&
    paints.length === pieces.length &&
    pieces.every((p, i) => slots[i] === p.home && paints[i] === (p.paint ?? -1)),
  solve: ({ pieces }) => ({ slots: pieces.map((p) => p.home), paints: pieces.map((p) => p.paint ?? -1) }),
  minMs(spec, equipment) {
    const todo = jobs(spec);
    const helped = Math.min(EFFECTS.assist[equipment.refactor_tool]!, todo.length - 1);
    return todo.slice(helped).reduce((sum, { what }) => sum + (what === 'slip' ? 170 : 60), 0);
  },
  code({ pieces }, words) {
    const broken = pieces.filter((p) => p.slip || p.coats).slice(0, 5);
    const block = (whole: boolean) => [
      `export const ${cap(words.thing)}Screen = () => (`,
      `  <Screen title="${cap(words.things)}">`,
      ...broken.map(({ kind, slip, coats, paint }) => {
        const color = coats ? ` color="${PAINTS[whole ? paint! : coats[0]!]}"` : '';
        const place = !slip ? '' : whole ? ` area="${kind}"` : ` style={{ left: ${Math.round(slip.dx * 40)}, top: ${Math.round(slip.dy * 40)} }}`;
        return `    <${cap(kind)}${color}${place} />`;
      }),
      `  </Screen>`,
      `);`,
    ];
    return { before: block(false), after: block(true) };
  },
};
