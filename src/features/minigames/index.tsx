'use client';
import { type ComponentType, lazy } from 'react';
import type { BugType } from '@/game/config/bugs';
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

const GAMES = {
  ...READY,
  ...Object.fromEntries(Object.entries(LOADERS).map(([type, load]) => [type, lazy(() => load().then((game) => ({ default: game as unknown as Game })))])),
} as unknown as Record<BugType, Game>;

export const minigameFor = (type: BugType): Game => GAMES[type];
/** Fetches mechanics before they are needed, so opening a bug never waits. */
export function preloadMinigames(types: Iterable<BugType>): void {
  for (const type of new Set(types)) if (type in LOADERS) void LOADERS[type as keyof typeof LOADERS]().catch(() => {});
}
