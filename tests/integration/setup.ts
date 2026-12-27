import { createDatabase, migrateAndSeed, startLocalDb } from '../../scripts/db';
import { localUrl } from '../../scripts/env';

/** Every run starts from an empty, freshly migrated database on the local server. */
export default async function setup() {
  const url = localUrl('fixthebug_test');
  await startLocalDb();
  await createDatabase('fixthebug_test', { drop: true });
  migrateAndSeed(url);
  process.env.DATABASE_URL = url;
  process.env.NEXT_PUBLIC_SUPABASE_URL = ''; // built-in accounts, whatever .env says
}
