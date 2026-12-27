import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentAccount, signIn, signOut, signUp, startGuest } from '@/server/auth';
import { db } from '@/server/db';
import { CookieJar } from './cookies';

const jar = vi.hoisted(() => ({ current: null as unknown as CookieJar }));
vi.mock('next/headers', () => ({ cookies: async () => jar.current }));

const DAY = 86_400_000;
let n = 0;
const address = () => `somebody-${process.pid}-${++n}@example.com`;
const browser = () => (jar.current = new CookieJar());
const said = (work: Promise<unknown>) => work.then(() => 'done', (e: Error) => e.message);
beforeEach(() => void browser());
afterAll(() => db.$disconnect());

/** A guest in a new browser, with the row behind their session. */
async function guest() {
  browser();
  await startGuest();
  const { userId } = (await currentAccount())!;
  const row = () => db.session.findMany({ where: { userId } });
  return { userId, sessions: row };
}

describe('built-in accounts', () => {
  it('keep whoever keeps playing signed in', async () => {
    const { userId, sessions } = await guest();
    const left = async (days: number) => db.session.updateMany({ where: { userId }, data: { expiresAt: new Date(Date.now() + days * DAY) } });
    const daysLeft = async () => Math.round(((await sessions())[0]!.expiresAt.getTime() - Date.now()) / DAY);
    await left(300);
    await currentAccount();
    expect(await daysLeft()).toBe(300); // not on every call
    await left(20);
    jar.current.rendering = true;
    await currentAccount();
    expect(await daysLeft()).toBe(20); // the cookie could not be renewed, so neither is the row
    jar.current.rendering = false;
    jar.current.options = undefined;
    expect((await currentAccount())?.userId).toBe(userId);
    expect(await daysLeft()).toBe(365);
    expect(jar.current.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
    await left(-1);
    expect(await currentAccount()).toBeNull();
  });
});
