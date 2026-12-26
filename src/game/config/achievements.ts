import type { World } from '../types';
import { BUG_TYPES } from './bugs';
import { masteryStars } from './economy';
import type { CosmeticKey } from './office';

export interface AchievementDef {
  name: string;
  text: string;
  goal: number;
  value: (world: World) => number;
  rep: number;
  cosmetic?: CosmeticKey;
}

const stat = (key: keyof World['player']['stats']) => (w: World) => w.player.stats[key];
const mastery = (type: (typeof BUG_TYPES)[number]) => (w: World) => w.mastery[type].fixed;
const level = (w: World) => w.player.level;

export const ACHIEVEMENTS = {
  first_fix: { name: 'It was a semicolon', text: 'Repair your first bug', goal: 1, value: stat('handFixes'), rep: 2 },
  first_contract: { name: 'Shipped it', text: 'Deliver your first contract', goal: 1, value: stat('contracts'), rep: 2 },
  fixes_50: { name: 'Getting the hang of it', text: 'Repair 50 bugs by hand', goal: 50, value: stat('handFixes'), rep: 5 },
  fixes_250: { name: 'Clean hands', text: 'Repair 250 bugs by hand', goal: 250, value: stat('handFixes'), rep: 15 },
  fixes_1000: { name: 'Ten thousand hours', text: 'Repair 1,000 bugs by hand', goal: 1000, value: stat('handFixes'), rep: 60 },
  scrub_25: { name: 'Elbow grease', text: 'Scrub 25 corrupted blocks', goal: 25, value: mastery('corruption'), rep: 5 },
  scrub_200: { name: 'Spotless', text: 'Scrub 200 corrupted blocks', goal: 200, value: mastery('corruption'), rep: 25, cosmetic: 'trail_static' },
  untangle_50: { name: 'Al dente', text: 'Untangle 50 knots of spaghetti code', goal: 50, value: mastery('spaghetti'), rep: 20 },
  combo_10: { name: 'In the zone', text: 'Reach a 10 combo', goal: 10, value: stat('bestCombo'), rep: 8 },
  combo_25: { name: 'What is time', text: 'Reach a 25 combo', goal: 25, value: stat('bestCombo'), rep: 30 },
  contracts_10: { name: 'Repeat business', text: 'Deliver 10 contracts', goal: 10, value: stat('contracts'), rep: 6 },
  contracts_100: { name: 'Going concern', text: 'Deliver 100 contracts', goal: 100, value: stat('contracts'), rep: 40 },
  contracts_1000: { name: 'Too big to debug', text: 'Deliver 1,000 contracts', goal: 1000, value: stat('contracts'), rep: 200 },
  par_10: { name: 'Under budget', text: 'Beat the estimate 10 times', goal: 10, value: stat('parBeaten'), rep: 10 },
  par_75: { name: 'Early for everything', text: 'Beat the estimate 75 times', goal: 75, value: stat('parBeaten'), rep: 40 },
  critter_1: { name: 'Actual bug', text: 'Squash a literal bug', goal: 1, value: stat('critters'), rep: 2 },
  critter_50: { name: 'Pest control', text: 'Squash 50 literal bugs', goal: 50, value: stat('critters'), rep: 15, cosmetic: 'decor_cat' },
  first_hire: { name: 'Not alone any more', text: 'Hire your first agent', goal: 1, value: (w) => w.agents.length, rep: 5 },
  team_5: { name: 'Stand-up meeting', text: 'Have 5 agents on the team', goal: 5, value: (w) => w.agents.length, rep: 15 },
  team_12: { name: 'All hands', text: 'Have 12 agents on the team', goal: 12, value: (w) => w.agents.length, rep: 50 },
  team_24: { name: 'Standing room only', text: 'Fill all 24 desks', goal: 24, value: (w) => w.agents.length, rep: 150 },
  agent_fix_100: { name: 'Delegation', text: 'Agents repair 100 bugs', goal: 100, value: stat('agentFixes'), rep: 10 },
  agent_fix_2500: { name: 'Hands off', text: 'Agents repair 2,500 bugs', goal: 2500, value: stat('agentFixes'), rep: 60 },
  agent_level_15: { name: 'They grow up so fast', text: 'Train an agent to level 15', goal: 15, value: (w) => Math.max(0, ...w.agents.map((a) => a.level)), rep: 30 },
  away_100: { name: 'Fixed in your sleep', text: 'Agents repair 100 bugs while you are away', goal: 100, value: stat('awayFixes'), rep: 15 },
  reviews_25: { name: 'Looks good to me', text: 'Review 25 patches', goal: 25, value: stat('reviews'), rep: 10 },
  hotfix_10: { name: 'Fire brigade', text: 'Answer 10 hotfix requests', goal: 10, value: stat('hotfixes'), rep: 15 },
  daily_7: { name: 'Regular', text: 'Deliver 7 daily contracts', goal: 7, value: stat('dailies'), rep: 20 },
  star_any_5: { name: 'Black belt', text: 'Earn all 5 stars in one kind of bug', goal: 5, value: (w) => Math.max(...BUG_TYPES.map((t) => masteryStars(w.mastery[t].fixed))), rep: 80 },
  star_all_1: { name: 'Generalist', text: 'Earn a star in every kind of bug', goal: BUG_TYPES.length, value: (w) => BUG_TYPES.filter((t) => masteryStars(w.mastery[t].fixed) >= 1).length, rep: 60 },
  office_studio: { name: 'Exposed brick', text: 'Move into the indie studio', goal: 2, value: (w) => w.player.officeTier, rep: 20 },
  office_top: { name: 'You can hear it from the road', text: 'Move into the data center', goal: 6, value: (w) => w.player.officeTier, rep: 300 },
  million: { name: 'Seven figures', text: 'Earn $1,000,000 in total', goal: 1_000_000, value: stat('moneyEarned'), rep: 25 },
  billion: { name: 'Unicorn', text: 'Earn $1,000,000,000 in total', goal: 1_000_000_000, value: stat('moneyEarned'), rep: 120 },
  level_25: { name: 'Quarter turn', text: 'Reach level 25', goal: 25, value: level, rep: 15 },
  level_50: { name: 'Gold master', text: 'Reach level 50', goal: 50, value: level, rep: 60, cosmetic: 'theme_gold' },
  level_100: { name: 'It fixes itself now', text: 'Reach level 100', goal: 100, value: level, rep: 500, cosmetic: 'trail_gold' },
} as const satisfies Record<string, AchievementDef>;
export type AchievementKey = keyof typeof ACHIEVEMENTS;
export const ACHIEVEMENT_KEYS = Object.keys(ACHIEVEMENTS) as AchievementKey[];

/** Weekly challenge pool. `metric` names a counter the engine bumps. */
export const CHALLENGES = {
  hand_60: { text: 'Repair 60 bugs by hand', metric: 'handFixes', goal: 60 },
  scrub_20: { text: 'Scrub 20 corrupted blocks', metric: 'bug:corruption', goal: 20 },
  syntax_20: { text: 'Snap in 20 missing characters', metric: 'bug:syntax', goal: 20 },
  loops_10: { text: 'Break 10 infinite loops', metric: 'bug:infinite_loop', goal: 10 },
  wires_12: { text: 'Rewire 12 broken functions', metric: 'bug:broken_function', goal: 12 },
  ship_12: { text: 'Deliver 12 contracts', metric: 'contracts', goal: 12 },
  par_6: { text: 'Beat the estimate 6 times', metric: 'parBeaten', goal: 6 },
  critters_12: { text: 'Squash 12 literal bugs', metric: 'critters', goal: 12 },
  daily_4: { text: 'Deliver 4 daily contracts', metric: 'dailies', goal: 4 },
  agents_150: { text: 'Have agents repair 150 bugs', metric: 'agentFixes', goal: 150 },
  hotfix_5: { text: 'Answer 5 hotfix requests', metric: 'hotfixes', goal: 5 },
} as const;
export type ChallengeKey = keyof typeof CHALLENGES;
export const CHALLENGE_KEYS = Object.keys(CHALLENGES) as ChallengeKey[];
