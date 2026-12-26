// Every bug category: when it appears, what it is worth and how it identifies itself.
export const BUG_TYPES = [
  'corruption',
  'syntax',
  'duplicate',
  'broken_function',
  'infinite_loop',
  'ui_bug',
  'memory_leak',
  'runtime',
  'test_failure',
  'spaghetti',
  'data_mismatch',
  'performance',
  'dependency',
  'race_condition',
  'security',
] as const;
export type BugType = (typeof BUG_TYPES)[number];

export interface BugDef {
  name: string;
  /** Imperative used on buttons and in logs. */
  verb: string;
  /** What the player does, shown the first time this bug appears. One short sentence. */
  hint: string;
  /** What is wrong, in plain words, for the inspector. */
  symptom: string;
  unlockLevel: number;
  /** Expected manual time at difficulty 1. Pay and XP scale from this, so no bug type out-earns another. */
  parSeconds: number;
  /** Identity colour (markers, workbench frame). */
  color: string;
}

export const BUGS: Record<BugType, BugDef> = {
  corruption: {
    name: 'Code Corruption',
    verb: 'Scrub',
    hint: 'Hold and drag across the grime to scrub it off.',
    symptom: 'Bit rot has grown over this block.',
    unlockLevel: 1,
    parSeconds: 8,
    color: '#e88148',
  },
  syntax: {
    name: 'Syntax Error',
    verb: 'Snap in',
    hint: 'Drag the missing character into the gap.',
    symptom: 'A character has fallen out of the code.',
    unlockLevel: 1,
    parSeconds: 5,
    color: '#ff6358',
  },
  duplicate: {
    name: 'Duplicate Code',
    verb: 'Toss',
    hint: 'Fling away every exact copy. Keep the original and anything different.',
    symptom: 'The same block was pasted more than once.',
    unlockLevel: 2,
    parSeconds: 9,
    color: '#f0a8c8',
  },
  broken_function: {
    name: 'Broken Function',
    verb: 'Rewire',
    hint: 'Pull a wire from each output to the input with the same shape.',
    symptom: 'Inputs and outputs are disconnected.',
    unlockLevel: 3,
    parSeconds: 11,
    color: '#58b0ff',
  },
  infinite_loop: {
    name: 'Infinite Loop',
    verb: 'Break out',
    hint: 'Turn the rings until the gaps line up with the exit.',
    symptom: 'This process never finds the way out.',
    unlockLevel: 5,
    parSeconds: 11,
    color: '#66dcd4',
  },
  ui_bug: {
    name: 'UI Bug',
    verb: 'Realign',
    hint: 'Drag pieces back onto their outlines. Tap a wrong colour to change it.',
    symptom: 'The interface has slid apart.',
    unlockLevel: 6,
    parSeconds: 13,
    color: '#ff9ecb',
  },
  memory_leak: {
    name: 'Memory Leak',
    verb: 'Weld',
    hint: 'Press and hold on a leaking joint until it seals.',
    symptom: 'Memory is spilling out of its block.',
    unlockLevel: 8,
    parSeconds: 12,
    color: '#7ad7ff',
  },
  runtime: {
    name: 'Runtime Error',
    verb: 'Swap part',
    hint: 'Watch it run, find the part that fails, and swap in the right one.',
    symptom: 'It crashes halfway through.',
    unlockLevel: 10,
    parSeconds: 13,
    color: '#ff8a5c',
  },
  test_failure: {
    name: 'Test Failure',
    verb: 'Tune',
    hint: 'Drag the numbers until every check goes green.',
    symptom: 'Expected values do not match.',
    unlockLevel: 12,
    parSeconds: 14,
    color: '#ff7b86',
  },
  spaghetti: {
    name: 'Spaghetti Code',
    verb: 'Untangle',
    hint: 'Move the knots until no two strands cross.',
    symptom: 'The logic is tied in knots.',
    unlockLevel: 16,
    parSeconds: 18,
    color: '#ffc875',
  },
  data_mismatch: {
    name: 'Bad Data',
    verb: 'Sort',
    hint: 'Flick each record into the column it belongs to.',
    symptom: 'Records are filed in the wrong place.',
    unlockLevel: 20,
    parSeconds: 12,
    color: '#a8d672',
  },
  performance: {
    name: 'Bottleneck',
    verb: 'Widen',
    hint: 'Move workers from idle stages to the clogged ones.',
    symptom: 'Traffic is stuck behind one slow stage.',
    unlockLevel: 24,
    parSeconds: 14,
    color: '#ffd35e',
  },
  dependency: {
    name: 'Broken Dependency',
    verb: 'Reconnect',
    hint: 'Fit each package where its connectors match.',
    symptom: 'Packages no longer fit together.',
    unlockLevel: 28,
    parSeconds: 16,
    color: '#c9a06a',
  },
  race_condition: {
    name: 'Race Condition',
    verb: 'Reorder',
    hint: 'Slide the tasks so nothing touches the same thing at the same time.',
    symptom: 'Two processes are fighting over the same thing.',
    unlockLevel: 32,
    parSeconds: 16,
    color: '#ff9f43',
  },
  security: {
    name: 'Open Ports',
    verb: 'Seal',
    hint: 'Draw one unbroken line through every open lock.',
    symptom: 'Parts of the system are exposed.',
    unlockLevel: 36,
    parSeconds: 16,
    color: '#b8a0ff',
  },
};

export const MAX_DIFFICULTY = 5;
const DIFFICULTY_MULT = [1, 1.35, 1.75, 2.2, 2.7] as const;

/** Effort units: 1.0 is roughly eight seconds of hands-on work. Drives pay, XP and agent work. */
export const bugValue = (type: BugType, difficulty: number) =>
  (BUGS[type].parSeconds / 8) * DIFFICULTY_MULT[Math.min(MAX_DIFFICULTY, Math.max(1, difficulty)) - 1]!;
