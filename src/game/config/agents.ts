import type { BugType } from './bugs';
import { price } from './economy';

export const AGENT_TYPES = [
  'intern',
  'debugger',
  'tester',
  'refactorer',
  'ui',
  'database',
  'performance',
  'security',
  'senior',
  'orchestrator',
] as const;
export type AgentType = (typeof AGENT_TYPES)[number];

export const AGENT_STATS = ['speed', 'accuracy', 'context', 'efficiency', 'multitask'] as const;
export type AgentStat = (typeof AGENT_STATS)[number];

export interface AgentDef {
  name: string;
  role: string;
  unlockLevel: number;
  hireCost: number;
  /** Effort units repaired per minute. A player manages about 4 to 5 by hand. */
  speed: number;
  /** Chance of a clean fix on a bug the agent can comfortably hold in context. */
  accuracy: number;
  /** Highest bug difficulty handled without an accuracy penalty. */
  context: number;
  /** Token cost multiplier; lower is thriftier. */
  efficiency: number;
  /** Bugs worked on at once. */
  multitask: number;
  /** Fixed at 1.6x speed with an accuracy bonus. */
  specialties: readonly BugType[];
  /** Everything else this agent may attempt. */
  canFix: readonly BugType[];
  color: string;
  names: readonly string[];
  /** Voice lines for the activity log, by moment. */
  lines: { start: string; done: string; fail: string; idle: string };
}

export const AGENTS: Record<AgentType, AgentDef> = {
  intern: {
    name: 'Intern Agent',
    role: 'Fixes simple syntax errors',
    unlockLevel: 4,
    hireCost: price(4, 1.3),
    speed: 1.1,
    accuracy: 0.74,
    context: 1,
    efficiency: 1,
    multitask: 1,
    specialties: ['syntax'],
    canFix: ['corruption', 'duplicate'],
    color: '#ffb640',
    names: ['Pip', 'Dot', 'Nib', 'Biscuit', 'Tad', 'Scout'],
    lines: { start: 'I know this one. I think.', done: 'It worked! Can I tell everyone?', fail: 'That was not the bracket I thought it was.', idle: 'Sharpening a pencil. Digitally.' },
  },
  debugger: {
    name: 'Debugging Agent',
    role: 'Hunts runtime and logic errors',
    unlockLevel: 9,
    hireCost: price(9, 3),
    speed: 1.35,
    accuracy: 0.8,
    context: 2,
    efficiency: 1,
    multitask: 1,
    specialties: ['runtime', 'infinite_loop', 'broken_function'],
    canFix: ['syntax', 'memory_leak', 'test_failure'],
    color: '#ff8a5c',
    names: ['Trace', 'Watson', 'Bloodhound', 'Clue', 'Marlowe', 'Sniff'],
    lines: { start: 'Something here is lying to me.', done: 'Case closed.', fail: 'The trail went cold.', idle: 'Re-reading old stack traces.' },
  },
  tester: {
    name: 'Testing Agent',
    role: 'Finds hidden bugs and runs the tests',
    unlockLevel: 14,
    hireCost: price(14, 4.5),
    speed: 1.2,
    accuracy: 0.9,
    context: 3,
    efficiency: 0.8,
    multitask: 1,
    specialties: ['test_failure'],
    canFix: ['syntax'],
    color: '#52dc8f',
    names: ['Checkers', 'Litmus', 'Beaker', 'Verity', 'Probe', 'Tilda'],
    lines: { start: 'Pressing every button twice.', done: 'All green. Suspiciously green.', fail: 'I broke it. That is my job.', idle: 'Writing a test for the tests.' },
  },
  refactorer: {
    name: 'Refactoring Agent',
    role: 'Tidies duplicate and tangled code',
    unlockLevel: 18,
    hireCost: price(18, 6),
    speed: 1.5,
    accuracy: 0.84,
    context: 3,
    efficiency: 0.95,
    multitask: 1,
    specialties: ['duplicate', 'spaghetti'],
    canFix: ['corruption', 'syntax', 'broken_function'],
    color: '#f0a8c8',
    names: ['Tidy', 'Mop', 'Fold', 'Marigold', 'Linen', 'Brooms'],
    lines: { start: 'Who lives like this?', done: 'There. You can breathe in here now.', fail: 'I moved it and now it is worse.', idle: 'Alphabetising the semicolons.' },
  },
  ui: {
    name: 'UI Agent',
    role: 'Straightens out broken interfaces',
    unlockLevel: 21,
    hireCost: price(21, 7),
    speed: 1.6,
    accuracy: 0.85,
    context: 3,
    efficiency: 0.95,
    multitask: 1,
    specialties: ['ui_bug', 'corruption'],
    canFix: ['syntax', 'duplicate'],
    color: '#ff9ecb',
    names: ['Hue', 'Kerning', 'Swatch', 'Margo', 'Bezel', 'Tint'],
    lines: { start: 'Two pixels to the left. Trust me.', done: 'Chef’s kiss. Pixel perfect.', fail: 'It looked fine on my screen.', idle: 'Comparing eleven near-identical blues.' },
  },
  database: {
    name: 'Database Agent',
    role: 'Puts data back where it belongs',
    unlockLevel: 25,
    hireCost: price(25, 9),
    speed: 1.75,
    accuracy: 0.87,
    context: 3,
    efficiency: 0.9,
    multitask: 1,
    specialties: ['data_mismatch'],
    canFix: ['test_failure', 'dependency', 'duplicate', 'syntax'],
    color: '#a8d672',
    names: ['Query', 'Ledger', 'Tuple', 'Stacks', 'Joinery', 'Rowan'],
    lines: { start: 'Every record has a home.', done: 'Filed, indexed, at peace.', fail: 'This row belongs to no table I know.', idle: 'Counting everything again, for pleasure.' },
  },
  performance: {
    name: 'Performance Agent',
    role: 'Clears bottlenecks and leaks',
    unlockLevel: 29,
    hireCost: price(29, 12),
    speed: 2.3,
    accuracy: 0.84,
    context: 4,
    efficiency: 1.1,
    multitask: 1,
    specialties: ['performance', 'memory_leak'],
    canFix: ['infinite_loop', 'race_condition', 'runtime', 'duplicate'],
    color: '#ffd35e',
    names: ['Turbo', 'Dash', 'Nitro', 'Zip', 'Pronto', 'Mach'],
    lines: { start: 'Nine milliseconds is an insult.', done: 'Blink and you missed it.', fail: 'Too fast. Overshot the fix.', idle: 'Timing how fast I can wait.' },
  },
  security: {
    name: 'Security Agent',
    role: 'Seals what should never be open',
    unlockLevel: 37,
    hireCost: price(37, 25),
    speed: 2.0,
    accuracy: 0.92,
    context: 4,
    efficiency: 0.95,
    multitask: 1,
    specialties: ['security', 'dependency'],
    canFix: ['race_condition', 'syntax', 'corruption'],
    color: '#b8a0ff',
    names: ['Bastion', 'Padlock', 'Sentry', 'Cipher', 'Moat', 'Warden'],
    lines: { start: 'Nobody move.', done: 'Locked. Checked. Locked again.', fail: 'I trust this code even less now.', idle: 'Watching the door.' },
  },
  senior: {
    name: 'Senior Agent',
    role: 'Handles anything, reviews the rest',
    unlockLevel: 42,
    hireCost: price(42, 35),
    speed: 2.6,
    accuracy: 0.95,
    context: 5,
    efficiency: 0.9,
    multitask: 2,
    specialties: ['race_condition', 'runtime', 'spaghetti'],
    canFix: [
      'corruption', 'syntax', 'duplicate', 'broken_function', 'infinite_loop', 'ui_bug', 'memory_leak',
      'test_failure', 'data_mismatch', 'performance', 'dependency', 'security',
    ],
    color: '#74c4ff',
    names: ['Moss', 'Quill', 'Granite', 'Old Faithful', 'Sage', 'Thatcher'],
    lines: { start: 'I wrote this bug. Fifteen years ago.', done: 'Deleted forty lines. Works now.', fail: 'Interesting. Let me get a coffee.', idle: 'Reading the manual. The whole manual.' },
  },
  orchestrator: {
    name: 'Orchestrator Agent',
    role: 'Runs the team: takes contracts, assigns bugs, delivers',
    unlockLevel: 50,
    hireCost: price(50, 55),
    // Only for running tests when there is no testing agent. About half as fast as one.
    speed: 0.6,
    accuracy: 0.98,
    context: 5,
    efficiency: 0.8,
    multitask: 1,
    specialties: [],
    canFix: [],
    color: '#9d92ff',
    names: ['Maestro', 'Tempo', 'Baton', 'Conductor', 'Metronome', 'Allegro'],
    lines: { start: 'Places, everyone.', done: 'And that is how it is done.', fail: 'Again, from the top.', idle: 'Humming the project plan.' },
  },
};

export const QUIRK_KEYS = ['night_owl', 'perfectionist', 'speedrunner', 'frugal', 'bookworm', 'lucky'] as const;
export type Quirk = (typeof QUIRK_KEYS)[number];
/** One quirk per hire. Small enough to add character, never enough to make a hire a mistake. Accuracy is added, the rest are factors. */
export const QUIRKS: Record<Quirk, { name: string; text: string; speed?: number; awaySpeed?: number; accuracy?: number; tokens?: number; learning?: number }> = {
  night_owl: { name: 'Night owl', text: '20% faster while you are away', awaySpeed: 1.2 },
  perfectionist: { name: 'Perfectionist', text: '+5% accuracy, 10% slower', speed: 0.9, accuracy: 0.05 },
  speedrunner: { name: 'Speedrunner', text: '15% faster, -4% accuracy', speed: 1.15, accuracy: -0.04 },
  frugal: { name: 'Frugal', text: 'Uses 20% fewer tokens', tokens: 0.8 },
  bookworm: { name: 'Bookworm', text: 'Learns 30% faster', learning: 1.3 },
  lucky: { name: 'Lucky', text: 'Failed fixes never cause regressions' },
};

export const AGENT_MAX_LEVEL = 30;
/** Added to speed and accuracy with every level. */
export const AGENT_LEVEL_SPEED = 0.02;
export const AGENT_LEVEL_ACCURACY = 0.003;
export const agentXpToNext = (level: number) => Math.round(12 * Math.pow(level, 1.55));

export interface StatUpgrade {
  name: string;
  text: string;
  /** What each tier adds. For token efficiency, what it multiplies token use by. */
  step: number;
  maxTier: number;
  /** Fraction of the agent's hire cost for the first tier. */
  costShare: number;
  growth: number;
}
export const STAT_UPGRADES: Record<AgentStat, StatUpgrade> = {
  speed: { name: 'Speed', text: '+12% repair speed', step: 0.12, maxTier: 10, costShare: 0.45, growth: 1.75 },
  accuracy: { name: 'Accuracy', text: '+2.5% clean fixes', step: 0.025, maxTier: 6, costShare: 0.4, growth: 1.9 },
  context: { name: 'Context', text: 'Holds bugs one difficulty higher', step: 1, maxTier: 4, costShare: 0.9, growth: 2.4 },
  efficiency: { name: 'Token efficiency', text: '-8% tokens per job', step: 0.92, maxTier: 6, costShare: 0.35, growth: 1.8 },
  multitask: { name: 'Multitasking', text: 'Works on one more bug at once', step: 1, maxTier: 2, costShare: 3, growth: 6 },
};
/** Price multiplier for each agent of the same type already on the team. */
export const REHIRE_GROWTH = 1.9;
/** Share of hiring and training costs that comes back when an agent leaves. */
export const AGENT_REFUND = 0.5;
