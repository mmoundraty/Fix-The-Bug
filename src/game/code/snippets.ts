// Believable little blocks of TypeScript, written with the client's own vocabulary.
// Keep every line under 58 characters so code fits a phone without side-scrolling.
import type { Words } from '../puzzles/types';
import { type Rng, int, pick, shuffle } from '../rng';

export const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const upper = (s: string) => s.replace(/([A-Z])/g, '_$1').toUpperCase();

interface Names {
  thing: string;
  things: string;
  Thing: string;
  Things: string;
  act: string;
  act2: string;
  Act: string;
  f: string;
  g: string;
  F: string;
  n: number;
}
export function names(rng: Rng, words: Words): Names {
  const [act, act2] = shuffle(rng, words.acts) as [string, string];
  const [f, g] = shuffle(rng, words.fields) as [string, string];
  return {
    thing: words.thing,
    things: words.things,
    Thing: cap(words.thing),
    Things: cap(words.things),
    act,
    act2,
    Act: cap(act),
    f,
    g,
    F: cap(f),
    n: int(rng, 2, 48),
  };
}

type Snippet = (n: Names) => string[];

/** Self-contained functions with brackets, quotes and semicolons: good raw material for damage. */
export const FUNCTIONS: Snippet[] = [
  (n) => [
    `export function ${n.act}(${n.thing}: ${n.Thing}) {`,
    `  const ${n.f} = ${n.thing}.${n.f} ?? 0;`,
    `  if (!${n.thing}.id) return null;`,
    `  return save({ ...${n.thing}, ${n.f} });`,
    `}`,
  ],
  (n) => [
    `export async function load${n.Things}(limit = ${n.n}) {`,
    `  const url = '/api/${n.things}?limit=' + limit;`,
    `  const response = await fetch(url);`,
    `  if (!response.ok) throw new Error('Offline');`,
    `  return response.json();`,
    `}`,
  ],
  (n) => [
    `export function sum${n.F}(${n.things}: ${n.Thing}[]) {`,
    `  let total = 0;`,
    `  for (const ${n.thing} of ${n.things}) {`,
    `    total += ${n.thing}.${n.f};`,
    `  }`,
    `  return total;`,
    `}`,
  ],
  (n) => [
    `export function format${n.F}(value: number) {`,
    `  const rounded = Math.round(value * 100) / 100;`,
    `  if (rounded === 0) return 'none';`,
    `  return rounded.toFixed(2);`,
    `}`,
  ],
  (n) => [
    `export function remember(${n.thing}: ${n.Thing}) {`,
    `  cache.set(${n.thing}.id, ${n.thing});`,
    `  if (cache.size > ${n.n * 10}) cache.clear();`,
    `  return cache.size;`,
    `}`,
  ],
  (n) => [
    `events.on('${n.act}', ({ id, ${n.f} }) => {`,
    `  const ${n.thing} = find${n.Thing}(id);`,
    `  if (${n.thing}) update(${n.thing}, { ${n.f} });`,
    `  log('${n.act}', id);`,
    `});`,
  ],
  (n) => [
    `export function pick${n.Thing}(${n.things}: ${n.Thing}[]) {`,
    `  const ready = ${n.things}.filter((x) => x.${n.f});`,
    `  ready.sort((a, b) => a.${n.g} - b.${n.g});`,
    `  return ready[0] ?? null;`,
    `}`,
  ],
  (n) => [
    `export function describe${n.Thing}(${n.thing}: ${n.Thing}) {`,
    `  const label = ${n.thing}.${n.f} ? 'ready' : 'waiting';`,
    `  return [${n.thing}.id, label].join(': ');`,
    `}`,
  ],
  (n) => [
    `export function ${n.act}All(${n.things}: ${n.Thing}[]) {`,
    `  const results = ${n.things}.map((x) => ${n.act}(x));`,
    `  report('${n.act}', results.length);`,
    `  return results.filter(Boolean);`,
    `}`,
  ],
];

/** Smaller pieces that sit between functions and make a file look lived in. */
export const FILLER: Snippet[] = [
  (n) => [`type ${n.Thing} = {`, `  id: string;`, `  ${n.f}: number;`, `  ${n.g}: string;`, `};`],
  (n) => [`const MAX_${upper(n.things)} = ${n.n * 4};`, `const DEFAULT_${upper(n.f)} = ${n.n};`],
  (n) => [`const cache = new Map<string, ${n.Thing}>();`],
  (n) => [`export const by${n.F} = (a: ${n.Thing}, b: ${n.Thing}) =>`, `  a.${n.f} - b.${n.f};`],
  (n) => [`export const is${n.Thing}Ready = (x: ${n.Thing}) =>`, `  x.${n.f} !== undefined && x.id !== '';`],
  (n) => [`const settings = {`, `  retries: ${(n.n % 5) + 1},`, `  ${n.f}: true,`, `};`],
  (n) => [`// ${cap(n.act)} first, then ${n.act2}. Order matters.`, `const steps = [${n.act}, ${n.act2}];`],
  (n) => [`export const empty${n.Thing} = { id: '', ${n.f}: 0 };`],
];

export function imports(rng: Rng, words: Words): string[] {
  const n = names(rng, words);
  return shuffle(rng, [
    `import { save, update } from './store';`,
    `import { log, report } from './log';`,
    `import { find${n.Thing} } from './${n.things}';`,
    `import type { ${n.Thing} } from './types';`,
  ]).slice(0, int(rng, 1, 3));
}

export const functionBlock = (rng: Rng, words: Words): string[] => pick(rng, FUNCTIONS)(names(rng, words));
