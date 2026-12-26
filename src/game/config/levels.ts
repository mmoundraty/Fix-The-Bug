import { AGENTS, AGENT_TYPES } from './agents';
import { BUGS, BUG_TYPES } from './bugs';
import { CONTRACTS, CONTRACT_KEYS, fractionalTier } from './contracts';
import { MODIFIERS, MODIFIER_KEYS, xpRate } from './economy';
import { EQUIPMENT, EQUIPMENT_KEYS } from './equipment';
import { OFFICE_TIERS } from './office';

export const MAX_LEVEL = 100;

/**
 * The pace of a career. `minutes` is how long an active player should spend at that level; `effort` is how many effort units
 * they and their team get through in a minute by then (measured with `npm run sim`). Levels in between are interpolated.
 * It adds up to about 70 hours.
 */
export const PACE = [
  { level: 1, minutes: 1, effort: 3 },
  { level: 5, minutes: 3, effort: 3.6 },
  { level: 10, minutes: 6.5, effort: 5 },
  { level: 20, minutes: 15, effort: 8 },
  { level: 30, minutes: 25, effort: 13 },
  { level: 40, minutes: 36, effort: 17 },
  { level: 50, minutes: 48, effort: 24 },
  { level: 60, minutes: 56, effort: 38 },
  { level: 75, minutes: 62, effort: 60 },
  { level: 90, minutes: 70, effort: 125 },
  { level: 100, minutes: 80, effort: 165 },
] as const;

/** XP needed to go from `level` to the next one. */
export function xpToNext(level: number): number {
  const next = Math.max(1, PACE.findIndex((p) => p.level > level));
  const [a, b] = level >= MAX_LEVEL ? [PACE.at(-1)!, PACE.at(-1)!] : [PACE[next - 1]!, PACE[next]!];
  const t = a === b ? 0 : (level - a.level) / (b.level - a.level);
  const between = (key: 'minutes' | 'effort') => a[key] + (b[key] - a[key]) * t;
  return Math.round(between('minutes') * between('effort') * xpRate(fractionalTier(level)));
}

export const CAREER = [
  { level: 1, title: 'Beginner Developer' },
  { level: 5, title: 'Junior Developer' },
  { level: 10, title: 'Freelance Developer' },
  { level: 20, title: 'Independent Developer' },
  { level: 30, title: 'Indie Studio Owner' },
  { level: 40, title: 'Startup Founder' },
  { level: 50, title: 'Engineering Manager' },
  { level: 60, title: 'Technology Company Owner' },
  { level: 75, title: 'Enterprise CEO' },
  { level: 90, title: 'AI Infrastructure Director' },
  { level: 100, title: 'AI Empire Founder' },
] as const;
export const careerStage = (level: number) => CAREER.findLast((stage) => level >= stage.level) ?? CAREER[0];

/** Whole systems that open at a level, as opposed to single items. */
export const FEATURES = {
  shop: 2,
  daily: 5,
  weekly: 10,
  hotfix: 6,
  autoApprove: 20,
} as const;
export type Feature = keyof typeof FEATURES;
const FEATURE_NAMES: Record<Feature, string> = {
  shop: 'Equipment shop',
  daily: 'Daily contract',
  weekly: 'Weekly challenges',
  hotfix: 'Hotfix requests',
  autoApprove: 'Automatic patch approval',
};

export interface Unlock {
  kind: 'bug' | 'contract' | 'agent' | 'equipment' | 'office' | 'feature' | 'modifier' | 'career';
  key: string;
  name: string;
}

/** Everything that becomes available on reaching exactly `level`. */
export function unlocksAt(level: number): Unlock[] {
  const out: Unlock[] = [];
  const stage = CAREER.find((s) => s.level === level);
  if (stage) out.push({ kind: 'career', key: String(level), name: stage.title });
  for (const key of BUG_TYPES) if (BUGS[key].unlockLevel === level) out.push({ kind: 'bug', key, name: BUGS[key].name });
  for (const key of CONTRACT_KEYS) if (CONTRACTS[key].level === level) out.push({ kind: 'contract', key, name: CONTRACTS[key].name });
  for (const key of AGENT_TYPES) if (AGENTS[key].unlockLevel === level) out.push({ kind: 'agent', key, name: AGENTS[key].name });
  OFFICE_TIERS.forEach((tier, i) => {
    if (i > 0 && tier.level === level) out.push({ kind: 'office', key: String(i), name: tier.name });
  });
  for (const key of Object.keys(FEATURES) as Feature[]) if (FEATURES[key] === level) out.push({ kind: 'feature', key, name: FEATURE_NAMES[key] });
  for (const key of MODIFIER_KEYS) if (MODIFIERS[key].level === level) out.push({ kind: 'modifier', key, name: MODIFIERS[key].name });
  for (const key of EQUIPMENT_KEYS)
    EQUIPMENT[key].tiers.forEach((tier, i) => {
      if (i > 0 && tier.level === level) out.push({ kind: 'equipment', key, name: tier.name });
    });
  return out;
}

/** The next level above `level` that unlocks anything, for "what am I playing towards". */
export function nextUnlock(level: number): { level: number; unlocks: Unlock[] } | null {
  for (let l = level + 1; l <= MAX_LEVEL; l++) {
    const unlocks = unlocksAt(l);
    if (unlocks.length) return { level: l, unlocks };
  }
  return null;
}
