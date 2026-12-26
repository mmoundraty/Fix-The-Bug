import { defineConfig } from 'prisma/config';
import './scripts/env';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // Migrations need a direct connection; poolers in transaction mode cannot run them.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL! },
});
