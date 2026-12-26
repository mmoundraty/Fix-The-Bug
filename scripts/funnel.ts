// Where do players stop? Counts players who ever reached each step, and how long it took half of them.
//   npm run funnel
import './env';
import pg from 'pg';

const STEPS = ['tutorial_started', 'first_bug_repaired', 'first_contract_completed', 'first_upgrade_purchased', 'first_agent_hired', 'first_automated_repair', 'first_offline_earnings', 'career_milestone'];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query<{ name: string; players: number; minutes: number | null }>(
  `WITH first AS (SELECT "playerId", "name", min("createdAt") AS at FROM "GameplayEvent" GROUP BY 1, 2)
   SELECT f."name", count(*)::int AS players, percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM f.at - p."createdAt") / 60)::float8 AS minutes
   FROM first f JOIN "PlayerProfile" p ON p."id" = f."playerId" GROUP BY 1`,
);
const by = new Map(rows.map((r) => [r.name, r]));
const all = by.get(STEPS[0]!)?.players ?? 0;
for (const step of STEPS) {
  const r = by.get(step);
  const share = all ? Math.round(((r?.players ?? 0) / all) * 100) : 0;
  console.log(step.padEnd(26), String(r?.players ?? 0).padStart(6), `${share}%`.padStart(5), r?.minutes == null ? '' : `half within ${r.minutes.toFixed(1)} min`);
}
const left = await client.query<{ what: string; n: number }>(
  `SELECT "name" || ' ' || coalesce("props"->>'type', "props"->>'key', '') AS what, count(*)::int AS n FROM "GameplayEvent"
   WHERE "name" IN ('minigame_abandoned', 'contract_abandoned') GROUP BY 1 ORDER BY 2 DESC LIMIT 12`,
);
if (left.rows.length) console.log('\nMost often given up on');
for (const r of left.rows) console.log(r.what.padEnd(40), String(r.n).padStart(6));
await client.end();
