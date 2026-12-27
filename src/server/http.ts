import 'server-only';
import type { z } from 'zod';
import { GameError } from '@/game/types';

const STATUS: Record<GameError['code'], number> = { not_found: 404, not_allowed: 409, too_fast: 425, invalid: 422, cannot_afford: 409, locked: 403, stale: 409 };
const MAX_BODY = 32_000;

export const fail = (status: number, code: string, message: string, retryMs?: number) => Response.json({ error: { code, message, retryMs } }, { status });

/** The body as text, or null as soon as it is too large. Strangers get this far, so the rest is never read. */
async function readText(body: Request['body']): Promise<string | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

/** Same-origin JSON only, bounded in size and checked against a schema. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T> | Response> {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  // An origin that is no address, such as "null" from a sandboxed frame, is not ours either.
  if (origin && URL.parse(origin)?.host !== host) return fail(403, 'forbidden', 'Wrong origin.');
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail(415, 'invalid', 'Send JSON.');
  const text = await readText(request.body);
  if (text === null) return fail(413, 'invalid', 'Too large.');
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail(400, 'invalid', 'Malformed JSON.');
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? parsed.data : fail(422, 'invalid', 'Unexpected request.');
}

/**
 * The database or the sign-in service was out of reach, or hung up halfway. Every command can be repeated without harm, and
 * after a 503 the page does so by itself. The words come from Prisma, PostgreSQL, its driver and Supabase; the outage test
 * cuts connections at random to see that none is missing.
 */
const OUTAGE =
  /P1001|P1008|P1017|P2028|P2037|DatabaseNotReachable|ConnectionClosed|SocketTimeout|TooManyConnections|terminating connection|database system is|Connection terminated|connection error|closed the connection|trying to connect|AuthRetryableFetchError/;
const isOutage = (error: unknown) => error instanceof Error && OUTAGE.test(`${error.name} ${'code' in error ? error.code : ''} ${error.message}`);

/** Refused commands become readable errors; anything unexpected is logged and hidden. */
export async function handle(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof GameError) return fail(STATUS[error.code], error.code, error.message, error.retryMs);
    console.error('[server]', error);
    if (isOutage(error)) return fail(503, 'server', 'We cannot reach your company right now. Your progress is safe.');
    return fail(500, 'server', 'Something broke on our side. Your progress is safe.');
  }
}
