import { price } from './economy';

// Equipment is owned in tiers. Tier 0 is what the player starts with and is always free.
export const EQUIPMENT_KEYS = [
  'scrubber',
  'keyboard',
  'mouse',
  'coffee',
  'workstation',
  'scanner',
  'monitor',
  'test_suite',
  'refactor_tool',
  'multi_fix',
  'server',
  'gpu',
  'night_ops',
  'pipeline',
] as const;
export type EquipmentKey = (typeof EQUIPMENT_KEYS)[number];

export interface EquipmentTier {
  name: string;
  /** What changes when you own this tier. Written for players, not accountants. */
  text: string;
  cost: number;
  level: number;
}
export interface EquipmentDef {
  name: string;
  group: 'hands' | 'desk' | 'automation';
  tiers: readonly EquipmentTier[];
}

/** `minutes` is how long an active player of that level works for it. */
const t = (name: string, text: string, level = 1, minutes = 0): EquipmentTier => ({ name, text, level, cost: price(level, minutes) });

export const EQUIPMENT: Record<EquipmentKey, EquipmentDef> = {
  scrubber: {
    name: 'Corruption scrubber',
    group: 'hands',
    tiers: [
      t('Pink eraser', 'Small and honest.'),
      t('Block eraser', 'Cleans a wider patch.', 1, 1.3),
      t('Fan sweep', 'New head: a wide bar for big patches.', 6, 1.5),
      t('Pulse charge', 'New head: tap to blast a circle clean.', 15, 5),
      t('Purge beam', 'New head: a thin beam that melts anything.', 31, 15),
    ],
  },
  keyboard: {
    name: 'Keyboard',
    group: 'hands',
    tiers: [
      t('Membrane board', 'Mushy, but every key works. Mostly.'),
      t('Mechanical board', 'Characters snap in from further away.', 2, 0.9),
      t('Backlit board', 'The right character lights up.', 9, 2),
      t('Macro board', 'Tap the gap and the right character flies in.', 22, 9),
    ],
  },
  mouse: {
    name: 'Debugging mouse',
    group: 'hands',
    tiers: [
      t('Office mouse', 'It has a ball in it.'),
      t('Precision mouse', 'Everything you drag snaps from further out.', 3, 1.2),
      t('Feather mouse', 'Even stronger magnetism.', 12, 3.5),
      t('Haptic mouse', 'Strongest magnetism. Pieces nearly place themselves.', 27, 12),
    ],
  },
  coffee: {
    name: 'Coffee setup',
    group: 'desk',
    tiers: [
      t('Instant coffee', 'Combos pay up to 1.5x.'),
      t('Pour-over', 'Combos last longer and pay up to 1.75x.', 4, 1),
      t('Espresso machine', 'Combos pay up to 2x.', 13, 4),
      t('Barista on staff', 'Combos pay up to 2.5x.', 33, 15),
    ],
  },
  workstation: {
    name: 'Workstation',
    group: 'desk',
    tiers: [
      t('Hand-me-down laptop', 'The fan is doing its best.'),
      t('Refurbished tower', 'Hand repairs pay 20% more.', 5, 1.8),
      t('Proper workstation', 'Hand repairs pay 45% more.', 14, 5),
      t('Liquid-cooled rig', 'Hand repairs pay 80% more.', 28, 14),
      t('Desk-side supercomputer', 'Hand repairs pay 130% more.', 47, 45),
      t('Quantum bench', 'Hand repairs pay 200% more.', 72, 100),
    ],
  },
  scanner: {
    name: 'Debug scanner',
    group: 'desk',
    tiers: [
      t('Flashlight', 'Hold Space to light up what is left in this file.'),
      t('Linter', 'Recharges twice as fast.', 6, 1),
      t('Deep scanner', 'Scanning also finds hidden bugs in this file.', 16, 6),
      t('X-ray scanner', 'One scan finds hidden bugs in the whole project.', 32, 14),
    ],
  },
  monitor: {
    name: 'Monitors',
    group: 'desk',
    tiers: [
      t('One small screen', 'Work on one contract at a time.'),
      t('Second monitor', 'Keep two contracts open.', 7, 2.5),
      t('Triple monitors', 'Keep three contracts open.', 24, 10),
      t('Video wall', 'Keep four contracts open.', 45, 35),
      t('Mission control', 'Keep six contracts open.', 66, 90),
    ],
  },
  test_suite: {
    name: 'Test runner',
    group: 'desk',
    tiers: [
      t('Manual tests', 'One test at a time, by hand.'),
      t('Automated tests', 'Tests run twice as fast.', 8, 2),
      t('Watch mode', 'Tests start by themselves once the last known bug is fixed.', 17, 6),
      t('Full coverage', 'New contracts hide half as many bugs.', 34, 25),
    ],
  },
  refactor_tool: {
    name: 'Refactoring tool',
    group: 'hands',
    tiers: [
      t('Sticky notes', 'You are the refactoring tool.'),
      t('Quick actions', 'Puzzles start with one piece already solved.', 11, 3),
      t('Smart refactor', 'Two pieces already solved.', 26, 10),
      t('Mind reader', 'Three pieces already solved.', 46, 40),
    ],
  },
  multi_fix: {
    name: 'Multi-file repair',
    group: 'hands',
    tiers: [
      t('Copy and paste', 'One fix fixes one thing.'),
      t('Find and replace', 'Every 6th hand repair also patches a similar bug.', 19, 7),
      t('Batch patcher', 'Every 4th hand repair patches another.', 36, 30),
      t('Codemod cannon', 'Every 2nd hand repair patches another.', 56, 60),
    ],
  },
  server: {
    name: 'Compute',
    group: 'automation',
    tiers: [
      t('Free tier', '80 tokens, slow refill.'),
      t('Local server', 'Holds 200 tokens. Refills faster.', 6, 1.2),
      t('Second-hand rack', 'Holds 500 tokens.', 15, 4),
      t('Server rack', 'Holds 1,200 tokens.', 26, 8),
      t('Server room', 'Holds 3,000 tokens.', 38, 32),
      t('AI compute cluster', 'Holds 8,000 tokens.', 52, 50),
      t('Regional cluster', 'Holds 20,000 tokens.', 69, 80),
      t('Orbital cluster', 'Holds 60,000 tokens.', 86, 200),
    ],
  },
  gpu: {
    name: 'GPU accelerator',
    group: 'automation',
    tiers: [
      t('Integrated graphics', 'Agents think at their own pace.'),
      t('Gaming GPU', 'Agents work 15% faster.', 10, 2.5),
      t('Twin GPUs', 'Agents work 35% faster.', 21, 7),
      t('Workstation GPU', 'Agents work 60% faster.', 31, 13),
      t('GPU tower', 'Agents work 90% faster.', 45, 40),
      t('GPU farm', 'Agents work 130% faster.', 60, 80),
      t('Custom silicon', 'Agents work 180% faster.', 78, 160),
    ],
  },
  night_ops: {
    name: 'Night shift',
    group: 'automation',
    tiers: [
      t('Leave the lights on', 'Agents work up to 2 hours while you are away, at half speed.'),
      t('Battery backup', '4 hours away, at 60% speed.', 11, 2.5),
      t('Remote alarm', '6 hours away, at 70% speed.', 23, 8),
      t('Night crew', '9 hours away, at 85% speed.', 39, 32),
      t('Follow the sun', '14 hours away, at full speed.', 58, 70),
    ],
  },
  pipeline: {
    name: 'Release pipeline',
    group: 'automation',
    tiers: [
      t('Upload by hand', 'You press Deliver yourself.'),
      t('Continuous delivery', 'Your Testing Agent delivers finished contracts.', 24, 7),
      t('Open inbox', 'Your Testing Agent takes the next contract, too.', 35, 25),
      t('Express release', 'Automatic deliveries pay 10% more.', 40, 30),
    ],
  },
};

/** Gameplay effects by owned tier. Index = tier. */
export const EFFECTS = {
  /** Scrub radius in px and cleaning strength (corruption hp per second under the brush). */
  brush: [
    { radius: 28, power: 12 },
    { radius: 38, power: 13.5 },
    { radius: 42, power: 15.5 },
    { radius: 47, power: 18 },
    { radius: 54, power: 22 },
  ],
  syntaxSnap: [44, 80, 90, 110],
  magnet: [1, 1.35, 1.75, 2.3],
  comboCap: [1.5, 1.75, 2, 2.5],
  comboWindowMs: [14000, 20000, 24000, 30000],
  handPay: [1, 1.2, 1.45, 1.8, 2.3, 3],
  scanCooldownMs: [8000, 4000, 3000, 2000],
  contractSlots: [1, 2, 3, 4, 6],
  testSpeed: [1, 2, 3, 4],
  hiddenBugMult: [1, 1, 1, 0.5],
  assist: [0, 1, 2, 3],
  multiFixEvery: [0, 6, 4, 2],
  tokenCap: [80, 200, 500, 1200, 3000, 8000, 20000, 60000],
  tokensPerMinute: [5, 11, 24, 52, 115, 270, 620, 1700],
  agentSpeed: [1, 1.15, 1.35, 1.6, 1.9, 2.3, 2.8],
  offlineHours: [2, 4, 6, 9, 14],
  offlineRate: [0.5, 0.6, 0.7, 0.85, 1],
  autoDeliverBonus: [1, 1, 1, 1.1],
} as const;
