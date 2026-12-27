import { price } from './economy';

export interface OfficeTier {
  name: string;
  text: string;
  level: number;
  cost: number;
  /** How many agents fit. */
  desks: number;
}
export const OFFICE_TIERS: readonly OfficeTier[] = [
  { name: 'Bedroom workstation', text: 'A desk, a lamp and big plans.', level: 1, cost: 0, desks: 2 },
  { name: 'Home office', text: 'A door that closes. Room for 3 agents.', level: 10, cost: price(10, 6), desks: 3 },
  { name: 'Indie studio', text: 'Exposed brick. Room for 5 agents.', level: 20, cost: price(20, 15), desks: 5 },
  { name: 'Startup office', text: 'There is a ping-pong table. Room for 8 agents.', level: 30, cost: price(30, 26), desks: 8 },
  { name: 'Company headquarters', text: 'Your name is on the building. Room for 12 agents.', level: 45, cost: price(45, 80), desks: 12 },
  { name: 'AI research facility', text: 'Visitors need badges. Room for 16 agents.', level: 62, cost: price(62, 130), desks: 16 },
  { name: 'AI data center', text: 'You can hear it from the road. Room for 24 agents.', level: 82, cost: price(82, 220), desks: 24 },
];

export type CosmeticKind = 'theme' | 'trail' | 'decor';
export interface Cosmetic {
  kind: CosmeticKind;
  name: string;
  text: string;
  /** Price, or null when it is earned through an achievement. */
  cost: number | null;
  level: number;
  /** What a theme or a trail is made of. */
  colors?: readonly string[];
}
/** Purely visual. None of these change a single number in the game. */
export const COSMETICS = {
  theme_midnight: { kind: 'theme', name: 'Midnight', text: 'The house colours.', cost: 0, level: 1, colors: ['#0a0d16', '#192035', '#b8a0ff', '#93e2a8'] },
  theme_phosphor: { kind: 'theme', name: 'Phosphor', text: 'Green glass from 1983.', cost: price(5, 3), level: 5, colors: ['#030a06', '#0b2114', '#6fe08d', '#d6f06a'] },
  theme_sherbet: { kind: 'theme', name: 'Sherbet', text: 'Sweet and slightly sour.', cost: price(14, 5), level: 14, colors: ['#1b1020', '#38203e', '#ff9fc0', '#ffd98a'] },
  theme_blueprint: { kind: 'theme', name: 'Blueprint', text: 'Drafting-table blue.', cost: price(25, 8), level: 25, colors: ['#071c3a', '#12396f', '#9cc9ff', '#ffffff'] },
  theme_gold: { kind: 'theme', name: 'Gold master', text: 'Earned by reaching level 50.', cost: null, level: 1, colors: ['#120e06', '#33270f', '#ffd35e', '#fff2c4'] },
  trail_foam: { kind: 'trail', name: 'Foam', text: 'Clean, blue, bubbly.', cost: 0, level: 1, colors: ['#ffffff', '#bfe9ff', '#8fd0ff'] },
  trail_embers: { kind: 'trail', name: 'Embers', text: 'Burn it off.', cost: price(7, 3), level: 7, colors: ['#ffe0a3', '#ffb35c', '#ff7a3d'] },
  trail_petals: { kind: 'trail', name: 'Petals', text: 'A gentler kind of clean.', cost: price(18, 5), level: 18, colors: ['#fff0f5', '#ffc2d9', '#ff9fc0'] },
  trail_static: { kind: 'trail', name: 'Static', text: 'Earned by scrubbing 200 corrupted blocks.', cost: null, level: 1, colors: ['#52dc8f', '#9d92ff', '#ffd35e', '#58b0ff'] },
  trail_gold: { kind: 'trail', name: 'Gold dust', text: 'Earned by reaching level 100.', cost: null, level: 1, colors: ['#fff6d6', '#ffd35e', '#d99a2b'] },
  decor_plant: { kind: 'decor', name: 'Office plant', text: 'Thrives on neglect.', cost: price(3, 2.5), level: 3 },
  decor_rug: { kind: 'decor', name: 'Good rug', text: 'Ties the room together.', cost: price(8, 3), level: 8 },
  decor_arcade: { kind: 'decor', name: 'Arcade cabinet', text: 'For morale. And high scores.', cost: price(20, 6), level: 20 },
  decor_aquarium: { kind: 'decor', name: 'Aquarium', text: 'One of them is a rubber duck.', cost: price(30, 10), level: 30 },
  decor_neon: { kind: 'decor', name: 'Neon sign', text: 'It says IT WORKS.', cost: price(42, 20), level: 42 },
  decor_cat: { kind: 'decor', name: 'Office cat', text: 'Earned by squashing 50 literal bugs.', cost: null, level: 1 },
} as const satisfies Record<string, Cosmetic>;
export type CosmeticKey = keyof typeof COSMETICS;
export const COSMETIC_KEYS = Object.keys(COSMETICS) as CosmeticKey[];
export const DEFAULT_COSMETICS: readonly CosmeticKey[] = ['theme_midnight', 'trail_foam'];
