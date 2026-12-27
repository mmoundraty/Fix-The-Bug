import 'server-only';
import { db } from './db';

/**
 * Fixed window in PostgreSQL, so the limit holds across server instances. For rare, sensitive actions.
 * Keys hold network and email addresses, so each call also throws away what is older than a day.
 */
export async function underLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const [row] = await db.$queryRaw<{ count: number }[]>`
    WITH "old" AS (DELETE FROM "RateLimit" WHERE "key" IN (
      SELECT "key" FROM "RateLimit" WHERE "windowStart" < now() - interval '1 day' AND "key" <> ${key} FOR UPDATE SKIP LOCKED))
    INSERT INTO "RateLimit" ("key", "windowStart", "count") VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < now() - ${windowMs} * interval '1 millisecond' THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < now() - ${windowMs} * interval '1 millisecond' THEN now() ELSE "RateLimit"."windowStart" END
    RETURNING "count"`;
  return row!.count <= max;
}

// ponytail: per-process bucket. Enough to stop a runaway client; the per-player row lock already
// serialises commands. Move to PostgreSQL if several instances must share one budget.
const buckets = new Map<string, { left: number; at: number }>();
const BURST = 40;
const PER_SECOND = 12;
export function commandAllowed(userId: string, now = Date.now()): boolean {
  if (buckets.size > 10_000) buckets.clear();
  const b = buckets.get(userId) ?? { left: BURST, at: now };
  b.left = Math.min(BURST, b.left + ((now - b.at) / 1000) * PER_SECOND);
  b.at = now;
  buckets.set(userId, b);
  if (b.left < 1) return false;
  b.left--;
  return true;
}
