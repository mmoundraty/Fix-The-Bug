// Who is playing? Everyone starts as a guest and can attach an email later without losing progress.
// Two backends behind the same five functions: Supabase Auth when configured, otherwise built-in
// accounts (scrypt passwords, hashed session tokens), so a fresh clone runs without credentials.
import 'server-only';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { GameError } from '@/game/types';
import { db } from './db';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const usesSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

const COOKIE = 'ftb_session';
const SESSION_DAYS = 365;
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_HTTP !== '1', path: '/' } as const;

export interface Account {
  userId: string;
  email: string | null;
  isGuest: boolean;
}

// ── Supabase ────────────────────────────────────────────────────────────────

async function supabase() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL!, SUPABASE_KEY!, {
    cookieOptions,
    global: {
      // Told to slow down while it renews a session, the library throws the session away, and that is the only key a guest
      // has. After a 503 it keeps it. Whoever filled in a form gets to hear the truth instead.
      fetch: async (url: Parameters<typeof fetch>[0], init?: RequestInit) => {
        const response = await fetch(url, init);
        const nobodyAsked = init?.method === 'GET' || String(url).includes('grant_type=refresh_token');
        return response.status === 429 && nobodyAsked ? new Response(null, { status: 503 }) : response;
      },
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Server components cannot set cookies; the next API call refreshes the session instead.
        }
      },
    },
  });
}
/** Our row for a Supabase user. The address stays there: it can move to another user, and a copy here would lock that one out. */
const mirror = (authId: string, isGuest: boolean) => db.user.upsert({ where: { authId }, create: { authId, isGuest }, update: { isGuest } });
const authFailed = (message: string): never => {
  throw new GameError('not_allowed', message);
};
/** "Cannot tell right now" is neither "nobody" nor "wrong password". An outage is passed on, so the page asks again. */
function passTrouble(error: { name: string; status?: number } | null): void {
  if (error?.name === 'AuthRetryableFetchError') throw error;
  if (error?.status === 429) authFailed('Too many attempts. Wait a few minutes.');
}

// ── Built-in accounts ───────────────────────────────────────────────────────

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number, options: object) => Promise<Buffer>;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password.normalize(), salt, 64, COST)).toString('base64')}`;
}
async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [, salt, hash] = stored.split('$');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  return timingSafeEqual(await derive(password.normalize(), Buffer.from(salt, 'base64'), expected.length, COST), expected);
}
/** Compared against when the email is unknown, so timing does not reveal which emails exist. */
let decoy: Promise<string> | undefined;

async function ownerOf(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email } });
  const ok = await checkPassword(password, user?.passwordHash ?? (await (decoy ??= hashPassword(randomBytes(12).toString('hex')))));
  return user && ok ? user : authFailed('Wrong email or password.');
}

const sessionEnd = () => new Date(Date.now() + SESSION_DAYS * 86_400_000);
/** Signs this browser in. Whatever session it had before ends, but not until the new one exists. */
async function openSession(userId: string): Promise<void> {
  const jar = await cookies();
  const old = jar.get(COOKIE)?.value;
  const token = randomBytes(32).toString('base64url');
  const expiresAt = sessionEnd();
  await db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
  jar.set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
  if (old) await db.session.deleteMany({ where: { tokenHash: hashToken(old) } });
}
/** Whoever keeps playing stays signed in. Only an API call may set the cookie; a page that is being rendered changes nothing. */
async function renewSession(token: string): Promise<void> {
  const expiresAt = sessionEnd();
  try {
    (await cookies()).set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
  } catch {
    return;
  }
  await db.session.updateMany({ where: { tokenHash: hashToken(token) }, data: { expiresAt } });
}
async function closeSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE);
}

// ── The five functions ──────────────────────────────────────────────────────

export async function currentAccount(): Promise<Account | null> {
  if (usesSupabase) {
    const { data, error } = await (await supabase()).auth.getClaims();
    passTrouble(error);
    if (!data) return null;
    const { sub, email } = data.claims;
    const isGuest = Boolean(data.claims.is_anonymous);
    let user = await db.user.findUnique({ where: { authId: sub } });
    if (user?.isGuest !== isGuest) user = await mirror(sub, isGuest);
    return { userId: user.id, email: email || null, isGuest };
  }
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  if (session.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * 86_400_000) await renewSession(token);
  return { userId: session.userId, email: session.user.email, isGuest: session.user.isGuest };
}

export async function startGuest(): Promise<void> {
  if (await currentAccount()) return;
  if (usesSupabase) {
    const { data, error } = await (await supabase()).auth.signInAnonymously();
    passTrouble(error);
    if (error || !data.user) return authFailed('Could not start a game right now.');
    await mirror(data.user.id, true);
    return;
  }
  const user = await db.user.create({ data: {} });
  await openSession(user.id);
}

/** Attaches an email to the current guest, or creates an account if nobody is playing yet. */
export async function signUp(email: string, password: string): Promise<{ confirmEmail: boolean }> {
  const account = await currentAccount();
  if (account && !account.isGuest) {
    // The page asks again when an answer got lost. That is no reason to report a failure, unless it is another password.
    if (account.email === email) {
      // The session stays as it is. If this answer gets lost as well, the browser still needs it.
      if (usesSupabase) await signIn(email, password);
      else await ownerOf(email, password);
      return { confirmEmail: false };
    }
    return authFailed('You are already signed in.');
  }
  if (usesSupabase) {
    const { auth } = await supabase();
    const { data, error } = account ? await auth.updateUser({ email, password }) : await auth.signUp({ email, password });
    passTrouble(error);
    if (error || !data.user) return authFailed('That email could not be used. Try signing in instead.');
    const confirmed = Boolean(data.user.email_confirmed_at);
    // The token in the browser still says "guest" and would for up to an hour.
    if (account && confirmed) await auth.refreshSession();
    await mirror(data.user.id, !confirmed);
    return { confirmEmail: !confirmed };
  }
  const refuseTaken = async () => {
    if (await db.user.findUnique({ where: { email } })) authFailed('That email could not be used. Try signing in instead.');
  };
  await refuseTaken();
  const data = { email, passwordHash: await hashPassword(password), isGuest: false };
  let saved = 1;
  try {
    if (account) ({ count: saved } = await db.user.updateMany({ where: { id: account.userId, isGuest: true }, data }));
    else await openSession((await db.user.create({ data })).id);
  } catch (error) {
    // Two people asking at once: the unique email let only one of them have it.
    await refuseTaken();
    throw error;
  }
  // Two forms sent at once for one guest: the first one counts.
  if (!saved) return authFailed('You are already signed in.');
  return { confirmEmail: false };
}

export async function signIn(email: string, password: string): Promise<void> {
  if (usesSupabase) {
    const { data, error } = await (await supabase()).auth.signInWithPassword({ email, password });
    passTrouble(error);
    if (error) return authFailed('Wrong email or password.');
    await mirror(data.user.id, false);
    return;
  }
  await openSession((await ownerOf(email, password)).id);
}

export async function signOut(): Promise<void> {
  // Of this browser only, like the built-in accounts. The library then clears the cookie even if it cannot reach the service.
  if (usesSupabase) await (await supabase()).auth.signOut({ scope: 'local' });
  else await closeSession();
}
