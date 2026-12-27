import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

const create = () => {
  // The embedded database that `npm run dev` starts; production must say where its database is.
  const local = process.env.NODE_ENV === 'development' ? 'postgresql://postgres@127.0.0.1:54329/fixthebug' : undefined;
  const connectionString = process.env.DATABASE_URL || local;
  // Building only reads the code; nothing connects before the first query.
  if (!connectionString && process.env.NEXT_PHASE !== 'phase-production-build') throw new Error('DATABASE_URL is not set. Run `npm run dev`, or see .env.example.');
  // Without the limit a request waits for a free or a new connection for as long as it takes.
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 10, connectionTimeoutMillis: 10_000 }) });
};

// Hot reload re-evaluates modules; keep one pool.
const globals = globalThis as unknown as { prisma?: ReturnType<typeof create> };
export const db = (globals.prisma ??= create());
export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
