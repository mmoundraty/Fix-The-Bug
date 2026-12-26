// What is worth doing next, so the player always has something to reach for.
import type { IconName } from '@/components/icons';
import { ACHIEVEMENTS, ACHIEVEMENT_KEYS } from '@/game/config/achievements';
import { AGENTS, AGENT_TYPES } from '@/game/config/agents';
import { EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { FEATURES, nextUnlock, xpToNext } from '@/game/config/levels';
import { OFFICE_TIERS } from '@/game/config/office';
import { hireCost } from '@/game/engine/commands';
import { challengeReward } from '@/game/engine/rewards';
import type { Snapshot } from '@/game/types';
import { compact, money, plural } from '@/lib/format';
import type { Overlay } from '@/stores/game';

export interface Goal {
  icon: IconName;
  title: string;
  note: string;
  /** 0..1; 1 means it can be done right now. */
  progress: number;
  go: Overlay;
}

export function nextGoal(snap: Snapshot): Goal | null {
  const { player, equipment, agents, jobs, challenges } = snap;
  const reviews = jobs.filter((j) => j.status === 'review').length;
  if (reviews) return { icon: 'eye', title: plural(reviews, 'patch to check', 'patches to check'), note: 'Is the code clean? You decide.', progress: 1, go: 'team' };
  if (challenges.some((c) => c.claimedAt === null && c.progress >= c.goal))
    return { icon: 'trophy', title: 'Weekly challenge done', note: `Collect ${money(challengeReward(player.level))}`, progress: 1, go: 'career' };

  const wishes: { icon: IconName; title: string; cost: number; go: Overlay }[] = [];
  if (player.level >= FEATURES.shop) {
    for (const key of EQUIPMENT_KEYS) {
      const tier = EQUIPMENT[key].tiers[equipment[key] + 1];
      if (tier && tier.level <= player.level) wishes.push({ icon: `eq_${key}`, title: tier.name, cost: tier.cost, go: 'shop' });
    }
    const office = OFFICE_TIERS[player.officeTier + 1];
    if (office && office.level <= player.level) wishes.push({ icon: 'monitor', title: office.name, cost: office.cost, go: 'shop' });
  }
  if (agents.length < OFFICE_TIERS[player.officeTier]!.desks) {
    // The newest kind of colleague is the interesting one.
    const type = AGENT_TYPES.findLast((t) => AGENTS[t].unlockLevel <= player.level && !agents.some((a) => a.type === t));
    if (type) wishes.push({ icon: 'team', title: AGENTS[type].name, cost: hireCost({ agents }, type), go: 'team' });
  }
  wishes.sort((a, b) => a.cost - b.cost);
  const best = wishes.findLast((w) => w.cost <= player.money);
  if (best) return { ...best, note: `Yours for ${money(best.cost)}`, progress: 1 };
  const next = wishes[0];
  if (next) return { ...next, note: `${money(next.cost - player.money)} to go`, progress: player.money / next.cost };

  const unlock = nextUnlock(player.level);
  if (!unlock) {
    // Everything is unlocked: the trophy that is closest to done.
    const open = ACHIEVEMENT_KEYS.filter((k) => !snap.achievements[k]).map((k) => ({ ...ACHIEVEMENTS[k], share: Math.min(1, ACHIEVEMENTS[k].value({ ...snap, ended: { contracts: [], jobs: [] } }) / ACHIEVEMENTS[k].goal) }));
    const trophy = open.sort((a, b) => b.share - a.share)[0];
    return trophy ? { icon: 'trophy', title: trophy.name, note: trophy.text, progress: trophy.share, go: 'career' } : null;
  }
  let need = 0;
  for (let level = player.level; level < unlock.level; level++) need += xpToNext(level);
  const news = unlock.unlocks.find((u) => u.kind !== 'career') ?? unlock.unlocks[0]!;
  return { icon: 'star', title: `Level ${unlock.level}`, note: `${news.name}. ${compact(need - player.xp)} XP to go`, progress: player.xp / need, go: 'career' };
}
