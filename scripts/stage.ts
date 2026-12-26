// Creates a player who is already some way into the game and prints their session token. For screenshots and
// end-to-end tests; it writes to the local development database only.
//   npx tsx scripts/stage.ts level=30 [away=8] [money=5000] [agents=0] [hotfix=1] [review=1] [fresh=1] [theme=theme_gold]
// fresh: has never seen most kinds of bug. review: an agent is waiting for a verdict. hotfix: a call comes in on arrival.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { ACHIEVEMENT_KEYS, ACHIEVEMENTS } from '../src/game/config/achievements';
import { AGENTS, AGENT_TYPES, QUIRK_KEYS } from '../src/game/config/agents';
import { BUGS, BUG_TYPES } from '../src/game/config/bugs';
import { EFFECTS, EQUIPMENT, EQUIPMENT_KEYS } from '../src/game/config/equipment';
import { xpToNext } from '../src/game/config/levels';
import { OFFICE_TIERS } from '../src/game/config/office';
import { dispatch } from '../src/game/engine/agents';
import { contractSlots, fillBoard, newWorld, offers, startContract } from '../src/game/engine/world';
import type { World } from '../src/game/types';
import { usesLocalDb } from './env';

// `server-only` is a marker that Next.js resolves by itself; plain Node has to be told it is empty.
registerHooks({ resolve: (name, context, next) => (name === 'server-only' ? { url: 'data:text/javascript,', format: 'module', shortCircuit: true } : next(name, context)) });
const { db } = await import('../src/server/db');
const { createWorld, saveWorld } = await import('../src/server/persist');

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) as Record<string, string | undefined>;
if (!usesLocalDb()) throw new Error('Only the embedded local database gets staged players.');

/** An empty newcomer to insert, and the veteran to save over them. */
function stage(level: number, now: number): { base: World; world: World } {
  const uuid = () => randomUUID() as string;
  const w = newWorld({ now: now - 3 * 86_400_000, uuid }, { id: uuid(), seed: 7, company: 'Semicolon & Sons' });
  w.contracts = [];
  const base = structuredClone(w);
  const ctx = { now, uuid };
  const p = w.player;
  Object.assign(p, {
    level, xp: Math.round(xpToNext(level) * 0.4), settledAt: now, reputation: Math.round(level ** 1.9),
    officeTier: OFFICE_TIERS.findLastIndex((t) => t.level <= level), autoApprove: false,
  });
  w.tutorial = { step: 9, done: true, seen: BUG_TYPES.filter((t) => BUGS[t].unlockLevel <= level) };
  for (const key of EQUIPMENT_KEYS) w.equipment[key] = Math.max(0, EQUIPMENT[key].tiers.findLastIndex((t, i) => i === 0 || t.level <= level - 3));
  p.money = Number(args.money ?? Math.round(60 * level ** 2.6));
  p.tokens = EFFECTS.tokenCap[w.equipment.server]! * 0.8;
  const fixes = level * 24;
  Object.assign(p.stats, { handFixes: fixes, agentFixes: level > 6 ? fixes * 2 : 0, contracts: level * 5, critters: level, moneyEarned: p.money * 3, bestCombo: Math.min(40, level), parBeaten: level * 2 });
  for (const type of BUG_TYPES) if (BUGS[type].unlockLevel <= level) w.mastery[type] = { fixed: Math.round((fixes / 6) * (1 - BUGS[type].unlockLevel / 110)), bestMs: BUGS[type].parSeconds * 520 };
  if (args.agents !== '0') {
    const pool = AGENT_TYPES.filter((t) => AGENTS[t].unlockLevel <= level);
    const desks = OFFICE_TIERS[p.officeTier]!.desks;
    // The best people first, then a second round of whoever is left.
    const crew = [...pool].reverse().concat([...pool].reverse().filter((t) => t !== 'orchestrator'), pool.filter((t) => t !== 'orchestrator')).slice(0, desks);
    crew.forEach((type, i) => {
      const names = AGENTS[type].names;
      w.agents.push({
        id: uuid(), type, name: names[i % names.length]!, seed: 101 + i * 37, quirk: QUIRK_KEYS[i % QUIRK_KEYS.length]!, level: Math.min(30, 1 + Math.floor((level - AGENTS[type].unlockLevel) / 2.5)), xp: 4,
        tiers: { speed: Math.min(10, Math.floor((level - AGENTS[type].unlockLevel) / 6)), accuracy: 1, context: 0, efficiency: 0, multitask: 0 }, contractId: null, paused: false, fixed: level * 6, failed: level, hiredAt: now - i * 3_600_000,
      });
    });
  }
  fillBoard(w, ctx);
  for (let i = contractSlots(w); i > 0; i--) {
    const offer = offers(w).find((c) => c.kind === 'standard');
    if (offer) startContract(offer, ctx, 1);
    fillBoard(w, ctx);
  }
  for (const key of ACHIEVEMENT_KEYS) if (ACHIEVEMENTS[key].value(w) >= ACHIEVEMENTS[key].goal) w.achievements[key] = now - 86_400_000;
  dispatch(w, ctx, () => {});
  if (args.hotfix) p.nextHotfixAt = now;
  if (args.fresh) {
    w.tutorial.seen = ['corruption', 'syntax'];
    for (const type of BUG_TYPES) if (type !== 'corruption' && type !== 'syntax') w.mastery[type] = { fixed: 0, bestMs: null };
  }
  const patch = args.review && w.jobs.find((j) => j.kind === 'repair');
  if (patch) Object.assign(patch, { status: 'review', flawed: true });
  if (args.theme) {
    w.cosmetics.push(args.theme as (typeof w.cosmetics)[number]);
    w.settings.theme = args.theme as typeof w.settings.theme;
  }
  return { base, world: w };
}

const now = Date.now() - Number(args.away ?? 0) * 3_600_000;
const { base, world } = stage(Number(args.level ?? 20), now);
const token = randomBytes(32).toString('base64url');
const user = await db.user.create({ data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 86_400_000 * 30) } } } });
await db.$transaction(async (tx) => {
  await createWorld(tx, user.id, base);
  await saveWorld(tx, base, world);
}, { timeout: 30_000 });
await db.$disconnect();
console.log(token);
