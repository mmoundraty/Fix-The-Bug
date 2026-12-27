// What a player gets while the database has a bad time. All traffic goes through a door that can be shut.
import net from 'node:net';
import pg from 'pg';
import { afterAll, expect, it, vi } from 'vitest';
import { handle } from '@/server/http';

const real = new URL(process.env.DATABASE_URL!);
const open = new Set<net.Socket>();
let shut = false;
const door = net.createServer((client) => {
  if (shut) return client.destroy();
  const server = net.connect(Number(real.port), real.hostname);
  const hangUp = () => (client.destroy(), server.destroy(), open.delete(client));
  open.add(client);
  for (const socket of [client, server]) socket.on('error', hangUp).on('close', hangUp);
  client.pipe(server).pipe(client);
});
await new Promise<void>((ready) => door.listen(0, '127.0.0.1', ready));
const url = new URL(real);
url.port = String((door.address() as net.AddressInfo).port);
url.searchParams.set('application_name', 'outage');
process.env.DATABASE_URL = url.href;
const { db } = await import('@/server/db');
const { runCommand } = await import('@/server/game');
const admin = new pg.Client({ connectionString: real.href });
await admin.connect();

const answer = async (work: () => Promise<unknown>) => (await handle(async () => Response.json(await work()))).status;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
afterAll(async () => {
  await admin.end();
  await db.$disconnect();
  door.close();
});

it('a connection that is refused, cut or terminated is always "try again", never "it broke"', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const users = await Promise.all(Array.from({ length: 6 }, async () => (await db.user.create({ data: {} })).id));
  const seen: Record<number, number> = {};
  const end = Date.now() + 4000;
  const play = async (userId: string) => {
    while (Date.now() < end) {
      const status = await answer(() => runCommand(userId, { type: 'sync' }));
      seen[status] = (seen[status] ?? 0) + 1;
    }
  };
  const trouble = async () => {
    for (let i = 0; Date.now() < end; i++) {
      await pause(30 + ((i * 37) % 60));
      if (i % 3 === 0) [...open][i % Math.max(1, open.size)]?.destroy();
      else if (i % 3 === 1) await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'outage' ORDER BY random() LIMIT 1`);
      else {
        shut = true;
        await pause(25);
        shut = false;
      }
    }
  };
  await Promise.all([...users.map(play), trouble()]);
  expect(Object.keys(seen).sort()).toEqual(['200', '503']);
  expect(seen[503]).toBeGreaterThan(20);
  for (const userId of users) expect(await answer(() => runCommand(userId, { type: 'sync' }))).toBe(200);
});

it('a mistake of ours is still reported as one', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(await answer(async () => { throw new TypeError('x is not a function'); })).toBe(500);
  const { id } = await db.user.create({ data: {} });
  expect(await answer(() => db.user.create({ data: { id } }))).toBe(500);
});
