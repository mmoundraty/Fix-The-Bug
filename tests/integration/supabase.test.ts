// The Supabase half of src/server/auth.ts: the real library, talking to a stand-in for the service.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { CookieJar } from './cookies';

const jar = vi.hoisted(() => ({ current: null as unknown as CookieJar }));
vi.mock('next/headers', () => ({ cookies: async () => jar.current }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.example');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
vi.stubEnv('NODE_ENV', 'production');
const { currentAccount, signIn, signOut, signUp, startGuest } = await import('@/server/auth');
const { db } = await import('@/server/db');

const now = () => Math.floor(Date.now() / 1000);
const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const reply = (status: number, body: object = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-supabase-api-version': '2024-01-01' } });

/** Whom the service knows as the bearer of the session in the browser. */
let who = { id: '', email: '', guest: true };
/** Seconds until the next token runs out. */
let lifetime = 3600;
const person = () => ({ id: who.id, aud: 'authenticated', role: 'authenticated', email: who.email, is_anonymous: who.guest, email_confirmed_at: who.guest ? undefined : new Date().toISOString(), app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() });
const session = () => {
  const exp = now() + lifetime;
  const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: who.id, email: who.email, is_anonymous: who.guest, exp, iat: exp - 3600, role: 'authenticated', aud: 'authenticated', session_id: who.id, aal: 'aal1', iss: 'x' })}.${'x'.repeat(43)}`;
  return { access_token: token, token_type: 'bearer', expires_in: lifetime, expires_at: exp, refresh_token: randomUUID(), user: person() };
};
const asked: string[] = [];
const service = {
  token: () => reply(200, session()),
  signup: () => ((who = { id: randomUUID(), email: '', guest: true }), reply(200, session())),
  logout: () => reply(204),
};
const usual = { ...service };
vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
  const { host, pathname, search } = new URL(input instanceof Request ? input.url : input);
  if (host !== 'project.supabase.example') throw new Error(`no network here: ${host}`);
  const path = pathname.replace('/auth/v1/', '');
  asked.push(path + search);
  if (path === 'token' || path === 'signup' || path === 'logout') return service[path]();
  if (init?.method === 'PUT') who = { ...who, email: JSON.parse(String(init.body)).email, guest: false };
  return reply(200, person());
});
// The library tries a failed refresh again for 25 seconds. Its pauses pass faster here.
const later = globalThis.setTimeout;
vi.stubGlobal('setTimeout', (run: () => void, ms = 0) => later(run, ms >= 200 && Math.log2(ms / 200) % 1 === 0 ? ms / 200 : ms));

beforeEach(() => {
  jar.current = new CookieJar();
  Object.assign(service, usual);
  asked.length = 0;
  lifetime = 3600;
  for (const method of ['warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {});
});
afterAll(() => db.$disconnect());

it.each([
  ['is told to slow down', () => reply(429, { code: 'over_request_rate_limit', message: 'Request rate limit reached' })],
  ['gets an error', () => reply(500, { message: 'unexpected' })],
  ['gets no answer', () => { throw new TypeError('fetch failed'); }],
])('a guest who comes back while the server %s keeps their company', async (_, failure) => {
  lifetime = -60; // an hour has passed
  await startGuest();
  const { id } = await db.user.findUniqueOrThrow({ where: { authId: who.id } });
  service.token = failure;
  await expect(currentAccount()).rejects.toMatchObject({ name: 'AuthRetryableFetchError' });
  await expect(startGuest()).rejects.toMatchObject({ name: 'AuthRetryableFetchError' });
  expect(asked.filter((path) => path === 'signup')).toHaveLength(1);
  Object.assign(service, usual);
  lifetime = 3600;
  expect(await currentAccount()).toEqual({ userId: id, email: null, isGuest: true });
});

it('a guest whose session is really gone can start again', async () => {
  lifetime = -60;
  await startGuest();
  service.token = () => reply(400, { code: 'refresh_token_not_found', message: 'Invalid Refresh Token: Refresh Token Not Found' });
  expect(await currentAccount()).toBeNull();
  lifetime = 3600;
  await startGuest();
  expect(await currentAccount()).toMatchObject({ isGuest: true });
});

it('the session cookie is out of reach for scripts and for plain http', async () => {
  await startGuest();
  expect(jar.current.options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
});

it('a guest who signs up is no guest any more', async () => {
  await startGuest();
  const { userId } = (await currentAccount())!;
  const email = `${randomUUID()}@example.com`;
  expect(await signUp(email, 'correct horse')).toEqual({ confirmEmail: false });
  expect(await currentAccount()).toEqual({ userId, email, isGuest: false });
});

it('signing out works in this browser even if the service does not', async () => {
  await startGuest();
  service.logout = () => reply(500, { message: 'unexpected' });
  await signOut();
  expect(asked).toContain('logout?scope=local');
  expect(jar.current.getAll()).toEqual([]);
  expect(await currentAccount()).toBeNull();
});

it('an address that moved to another account locks nobody out', async () => {
  const email = `${randomUUID()}@example.com`;
  await startGuest();
  await signUp(email, 'correct horse');
  // The first account is deleted in Supabase, then the same person signs up again.
  who = { id: randomUUID(), email, guest: false };
  await signIn(email, 'correct horse');
  expect(await currentAccount()).toMatchObject({ email, isGuest: false });
});

it('a form says when the service wants a break, instead of asking again and again', async () => {
  const slowDown = () => reply(429, { code: 'over_request_rate_limit', message: 'Request rate limit reached' });
  Object.assign(service, { signup: slowDown, token: slowDown });
  const message = 'Too many attempts. Wait a few minutes.';
  await expect(startGuest()).rejects.toThrow(message);
  await expect(signIn('somebody@example.com', 'correct horse')).rejects.toThrow(message);
  await expect(signUp('somebody@example.com', 'correct horse')).rejects.toThrow(message);
});

it('a wrong password is told apart from a service that is out of reach', async () => {
  service.token = () => reply(400, { code: 'invalid_credentials', message: 'Invalid login credentials' });
  await expect(signIn('somebody@example.com', 'wrong password')).rejects.toThrow('Wrong email or password.');
  service.token = () => reply(503);
  await expect(signIn('somebody@example.com', 'correct horse')).rejects.toMatchObject({ name: 'AuthRetryableFetchError' });
});
