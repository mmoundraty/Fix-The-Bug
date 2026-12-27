'use client';
import { type ComponentType, lazy, useEffect, useState } from 'react';
import type { BugType } from '@/game/config/bugs';
import { sleep } from '@/lib/sleep';
import { CorruptionGame } from './corruption';
import { SyntaxGame } from './syntax';
import type { MinigameProps } from './types';

type Game = ComponentType<MinigameProps<unknown, unknown> & { title?: boolean }>;

/** Needed in the first seconds of play, so these two ship with the page. */
const READY = { corruption: CorruptionGame, syntax: SyntaxGame };
/** Everything else arrives when a project that contains it is opened. */
const LOADERS = {
  duplicate: () => import('./duplicate').then((m) => m.DuplicateGame),
  broken_function: () => import('./broken_function').then((m) => m.BrokenFunctionGame),
  infinite_loop: () => import('./infinite_loop').then((m) => m.InfiniteLoopGame),
  ui_bug: () => import('./ui_bug').then((m) => m.UiBugGame),
  memory_leak: () => import('./memory_leak').then((m) => m.MemoryLeakGame),
  runtime: () => import('./runtime').then((m) => m.RuntimeGame),
  test_failure: () => import('./test_failure').then((m) => m.TestFailureGame),
  spaghetti: () => import('./spaghetti').then((m) => m.SpaghettiGame),
  data_mismatch: () => import('./data_mismatch').then((m) => m.DataMismatchGame),
  performance: () => import('./performance').then((m) => m.PerformanceGame),
  dependency: () => import('./dependency').then((m) => m.DependencyGame),
  race_condition: () => import('./race_condition').then((m) => m.RaceConditionGame),
  security: () => import('./security').then((m) => m.SecurityGame),
} satisfies Record<Exclude<BugType, keyof typeof READY>, () => Promise<unknown>>;

/** A file that does not arrive is asked for again, like every command: the network may only be gone for a moment. */
const persist = (load: () => Promise<unknown>, attempt = 0): Promise<unknown> =>
  load().catch(() => sleep(Math.min(15_000, 700 * 2 ** attempt)).then(() => persist(load, attempt + 1)));

const GAMES = {
  ...READY,
  ...Object.fromEntries(Object.entries(LOADERS).map(([type, load]) => [type, lazy(() => persist(load).then((game) => ({ default: game as Game })))])),
} as unknown as Record<BugType, Game>;

export const minigameFor = (type: BugType): Game => GAMES[type];
/** Holds the bench open while its game is on the way. If that takes long, the server may have moved on to a newer version of this page. */
export function Arriving() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="grid h-[300px] place-content-center justify-items-center gap-3" data-loading>
      {late && (
        <>
          <p>This tool is taking its time.</p>
          <button type="button" className="keycap keycap-sm" onClick={() => location.reload()}>Load the page again</button>
        </>
      )}
    </div>
  );
}
/** Fetches mechanics before they are needed, so opening a bug never waits. */
export function preloadMinigames(types: Iterable<BugType>): void {
  for (const type of new Set(types)) if (type in LOADERS) void LOADERS[type as keyof typeof LOADERS]().catch(() => {});
}
