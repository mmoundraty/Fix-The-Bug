import type { BugType } from '../config/bugs';
import { broken_function } from './broken_function';
import { corruption } from './corruption';
import { data_mismatch } from './data_mismatch';
import { dependency } from './dependency';
import { duplicate } from './duplicate';
import { infinite_loop } from './infinite_loop';
import { memory_leak } from './memory_leak';
import { performance } from './performance';
import { race_condition } from './race_condition';
import { runtime } from './runtime';
import { security } from './security';
import { spaghetti } from './spaghetti';
import { syntax } from './syntax';
import { test_failure } from './test_failure';
import type { Puzzle } from './types';
import { ui_bug } from './ui_bug';

export const PUZZLES = {
  corruption,
  syntax,
  duplicate,
  broken_function,
  infinite_loop,
  ui_bug,
  memory_leak,
  runtime,
  test_failure,
  spaghetti,
  data_mismatch,
  performance,
  dependency,
  race_condition,
  security,
} satisfies Record<BugType, unknown>;

/** The registry with specs and solutions erased, for code that handles every bug type alike. */
export const puzzleFor = (type: BugType) => PUZZLES[type] as unknown as Puzzle<unknown, unknown>;
export type * from './types';
