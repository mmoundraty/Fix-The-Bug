import type { BugType } from '../../../src/game/config/bugs';
import { fillGaps, scrub } from '../driver';
import { solve as duplicate } from './duplicate';
import { solve as broken_function } from './broken_function';
import { solve as infinite_loop } from './infinite_loop';
import { solve as ui_bug } from './ui_bug';
import { solve as memory_leak } from './memory_leak';
import { solve as runtime } from './runtime';
import { solve as test_failure } from './test_failure';
import { solve as spaghetti } from './spaghetti';
import { solve as data_mismatch } from './data_mismatch';
import { solve as performance } from './performance';
import { solve as dependency } from './dependency';
import { solve as race_condition } from './race_condition';
import { solve as security } from './security';
import type { Solver } from './types';

const corruption: Solver = (page) => scrub(page);
const syntax: Solver = (page) => fillGaps(page);

export const SOLVERS = {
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
} as Record<BugType, Solver<unknown, unknown>>;
