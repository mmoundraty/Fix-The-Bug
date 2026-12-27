import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentAccount, signIn, signOut, signUp, startGuest } from '@/server/auth';
import { db } from '@/server/db';
import { underLimit } from '@/server/limits';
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

  it('take one address and one only for a guest who signs up twice at once', async () => {
    const { userId } = await guest();
    const [a, b] = [address(), address()];
    const answers = await Promise.all([said(signUp(a, 'correct horse')), said(signUp(b, 'battery staple'))]);
    expect(answers.sort()).toEqual(['You are already signed in.', 'done']);
    const { email } = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(await said(signIn(email!, email === a ? 'correct horse' : 'battery staple'))).toBe('done');
  });

  it('do not report a failure when a sign-up is only repeated', async () => {
    const { sessions } = await guest();
    const email = address();
    expect(await said(signUp(email, 'correct horse'))).toBe('done');
    const before = await sessions();
    expect(await said(signUp(email, 'correct horse'))).toBe('done');
    // That answer may get lost, too, and with it any new cookie.
    expect(await sessions()).toEqual(before);
    expect(await said(signUp(email, 'battery staple'))).toBe('Wrong email or password.');
    expect(await said(signUp(address(), 'correct horse'))).toBe('You are already signed in.');
  });

  it('end the old session when somebody signs in, and only then', async () => {
    const owner = await guest();
    const email = address();
    await signUp(email, 'correct horse');
    const visitor = await guest();
    expect(await said(signIn(email, 'wrong password'))).toBe('Wrong email or password.');
    expect(await visitor.sessions()).toHaveLength(1);
    const create = vi.spyOn(db.session, 'create').mockRejectedValueOnce(new Error('gone'));
    expect(await said(signIn(email, 'correct horse'))).toBe('gone');
    create.mockRestore();
    expect(await visitor.sessions()).toHaveLength(1);
    await signIn(email, 'correct horse');
    expect(await visitor.sessions()).toHaveLength(0);
    expect((await currentAccount())?.userId).toBe(owner.userId);
    await signOut();
    expect(await currentAccount()).toBeNull();
  });
});

describe('rate limits', () => {
  /** A counter that was started some time ago, by the clock of the database. */
  const started = (key: string, secondsAgo: number) => db.$executeRaw`
    INSERT INTO "RateLimit" ("key", "windowStart", "count") VALUES (${key}, now() - ${secondsAgo} * interval '1 second', 5)
    ON CONFLICT ("key") DO UPDATE SET "windowStart" = excluded."windowStart"`;

  it('count within a window, start over after it, and forget addresses after a day', async () => {
    const [mine, theirs] = [address(), address()];
    const ask = () => underLimit(mine, 2, 60_000);
    expect(await ask()).toBe(true);
    expect(await ask()).toBe(true);
    expect(await ask()).toBe(false);
    await started(mine, 61);
    expect(await ask()).toBe(true);
    for (const key of [mine, theirs]) await started(key, 2 * 86_400);
    expect(await ask()).toBe(true);
    expect((await db.rateLimit.findMany({ where: { key: { in: [mine, theirs] } } })).map((r) => [r.key, r.count])).toEqual([[mine, 1]]);
  });
  it('do not get in the way of each other when many ask at once', async () => {
    const keys = Array.from({ length: 12 }, address);
    for (const key of keys) await started(key, 2 * 86_400);
    const answers = await Promise.all(keys.flatMap((key) => [underLimit(key, 5, 60_000), underLimit(key, 5, 60_000)]));
    expect(answers.every(Boolean)).toBe(true);
  });
});
