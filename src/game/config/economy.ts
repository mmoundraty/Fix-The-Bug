// Every balance number that is not tied to one item lives here.
// Change something, then run `npm run sim` to see what it does to thirty days of play.
import { fractionalTier } from './contracts';

export const ECONOMY = {
  /** Dollars per effort unit at contract tier 1, and growth per tier. */
  payBase: 14,
  payGrowth: 1.85,
  /** XP per effort unit at contract tier 1, and growth per tier. */
  xpBase: 9,
  xpGrowth: 1.3,
  /** Share of a contract's money and XP paid as each bug is fixed; the rest comes on delivery. */
  repairShare: 0.4,
  /** Agents earn the player less XP than hands-on work. */
  agentXpShare: 0.2,
  /** Delivering inside the estimated time pays this much extra on the delivery part. Never a penalty. */
  parBonus: 0.25,
  /** Reputation per delivered contract: base + tier * perTier. */
  repBase: 4,
  repPerTier: 3,
  /** Each reputation rank adds this to all contract pay. */
  repRankPay: 0.02,

  /** Combo multiplier gained per consecutive repair, up to the coffee tier's cap. */
  comboStep: 0.08,
  /** On top of the coffee's own time, a streak waits this long per second a repair normally takes. */
  comboMsPerParSecond: 1500,

  startMoney: 0,
  startTokens: 60,
  /** Tokens an agent spends per effort unit, before efficiency. */
  tokensPerEffort: 5,
  /** Bigger products are heavier work for agents (not for the player), which keeps jobs readable on screen. */
  workGrowth: 1.2,
  /** Share of the token cap returned by each hand repair, so playing always helps the team. */
  tokenPerHandFix: 0.04,

  /** Every hand repair pushes the whole team: each running agent job jumps this far ahead. */
  pushMs: 7000,

  /** Agents skip bugs the player is holding open. */
  claimMs: 180_000,
  /** Gaps longer than this count as time away. */
  offlineAfterMs: 5 * 60_000,
  /** Most agent events simulated in one catch-up. Beyond it the rest of the night is extrapolated. */
  maxCatchUpEvents: 5_000,

  /** Hotfix requests: a rare, well-paid bug only the player can take. */
  hotfixEveryMs: [5 * 60_000, 9 * 60_000] as const,
  hotfixWindowMs: 90_000,
  /** Pay as a multiple of a normal bug of the same kind. */
  hotfixPay: 6,

  /** Literal insects. */
  critterCooldownMs: 40_000,
  critterMaxPerContract: 4,
  critterPay: 0.5,

  boardSize: 3,
  rerollCooldownMs: 60_000,
  /** Older kinds of product stay worth taking: pay per effort drops only this much per tier below your best. */
  olderTierPay: 0.88,
  abandonRepLoss: 2,

  dailyPay: 1.6,
  weeklyCount: 3,
  /** Weekly challenge reward, in effort units of contract pay. */
  weeklyEffort: 45,

  /** Agent job results when the clean fix fails: weights for each kind of trouble. */
  trouble: { review: 5, slow: 3, fail: 1.6, regression: 0.8 },
  /** Each failed attempt makes the next one on that bug more likely to work, so nothing loops forever. */
  retryBonus: 0.15,
  /** Chance that a patch sent for review is actually flawed. */
  flawedShare: 0.5,
  maxOpenReviews: 6,
  maxRegressionsPerContract: 2,
  regressionPay: 0.5,
  /** Extra speed and accuracy on an agent's specialties, and from having an orchestrator. */
  specialtySpeed: 1.6,
  specialtyAccuracy: 0.08,
  orchestratorSpeed: 1.2,
  /** Finding one hidden bug, or running a full test pass, in effort units. */
  searchEffort: 0.6,
  testEffort: 0.8,
} as const;

/** Tiers may be fractional: rates climb a little with every level, not only when a new product unlocks. */
export const payRate = (tier: number) => ECONOMY.payBase * Math.pow(ECONOMY.payGrowth, tier - 1);
export const xpRate = (tier: number) => ECONOMY.xpBase * Math.pow(ECONOMY.xpGrowth, tier - 1);

/** What an active player and their team earn in a minute at `level`. Measured with `npm run sim`. */
export const incomeAt = (level: number) => payRate(fractionalTier(level)) * 2.4 * 1.055 ** level;
/** Every price tag is a number of minutes of work, so prices follow any change to pay. Rounded to two digits. */
export const price = (level: number, minutes: number) => Number((incomeAt(level) * minutes).toPrecision(2));

/** Contract twists. `level` is when they start appearing on the board. */
export const MODIFIERS = {
  legacy: { name: 'Legacy code', text: 'Twice the corruption, 30% more pay', level: 7, pay: 1.3, xp: 1.1, weight: 3 },
  infested: { name: 'Infested', text: 'Crawling with literal bugs. Triple bounty', level: 9, pay: 1.15, xp: 1, weight: 2 },
  undocumented: { name: 'Undocumented', text: 'More hidden bugs, 40% more XP', level: 12, pay: 1.1, xp: 1.4, weight: 2 },
  rush: { name: 'Rush job', text: 'Beat the estimate for double the time bonus', level: 15, pay: 1.1, xp: 1.05, weight: 2 },
  golden: { name: 'Golden client', text: 'Rare. Pays two and a half times as much', level: 20, pay: 2.5, xp: 1.25, weight: 0.6 },
} as const;
export type Modifier = keyof typeof MODIFIERS;
export const MODIFIER_KEYS = Object.keys(MODIFIERS) as Modifier[];

/** Reputation needed for each rank. */
export const REP_RANKS = [
  { name: 'Unknown', at: 0 },
  { name: 'Word of mouth', at: 40 },
  { name: 'Recommended', at: 140 },
  { name: 'Trusted', at: 360 },
  { name: 'Sought after', at: 800 },
  { name: 'Renowned', at: 1700 },
  { name: 'Industry name', at: 3600 },
  { name: 'Household name', at: 7500 },
  { name: 'Institution', at: 16000 },
  { name: 'Legend', at: 34000 },
] as const;
export function repRank(reputation: number) {
  let index = 0;
  while (index + 1 < REP_RANKS.length && reputation >= REP_RANKS[index + 1]!.at) index++;
  return { index, ...REP_RANKS[index]!, next: REP_RANKS[index + 1] ?? null };
}

/** Hand repairs of one bug type needed for each mastery star, and the pay bonus per star. */
export const MASTERY_STARS = [10, 40, 120, 350, 1000] as const;
export const MASTERY_PAY_PER_STAR = 0.05;
export const masteryStars = (fixed: number) => MASTERY_STARS.filter((at) => fixed >= at).length;
