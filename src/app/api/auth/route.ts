import { z } from 'zod';
import { currentAccount, signIn, signOut, signUp, startGuest } from '@/server/auth';
import { fail, handle, readBody } from '@/server/http';
import { underLimit } from '@/server/limits';

const credentials = { email: z.email().max(200).transform((e) => e.toLowerCase()), password: z.string().min(8).max(200) };
const schema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('guest') }),
  z.strictObject({ type: z.literal('sign_up'), ...credentials }),
  z.strictObject({ type: z.literal('sign_in'), ...credentials }),
  z.strictObject({ type: z.literal('sign_out') }),
]);
const MINUTE = 60_000;

export const POST = (request: Request) =>
  handle(async () => {
    const body = await readBody(request, schema);
    if (body instanceof Response) return body;
    // Next.js fills this in where no proxy does. Behind a proxy the first address is the visitor's, provided the proxy
    // replaces what visitors send themselves. They may send anything, so it is cut to the length of an address.
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) || 'local';
    const limited = () => fail(429, 'slow_down', 'Too many attempts. Wait a few minutes.', 60_000);
    let confirmEmail = false;
    switch (body.type) {
      case 'guest':
        if (!(await underLimit(`guest:${ip}`, 60, 10 * MINUTE))) return limited();
        await startGuest();
        break;
      case 'sign_up':
        if (!(await underLimit(`signup:${ip}`, 20, 10 * MINUTE))) return limited();
        ({ confirmEmail } = await signUp(body.email, body.password));
        break;
      case 'sign_in':
        if (!(await underLimit(`signin:${ip}`, 40, 10 * MINUTE)) || !(await underLimit(`signin:${body.email}`, 8, 10 * MINUTE))) return limited();
        await signIn(body.email, body.password);
        break;
      case 'sign_out':
        await signOut();
    }
    const account = body.type === 'sign_out' ? null : await currentAccount();
    return Response.json({ account: account && { email: account.email, isGuest: account.isGuest }, confirmEmail });
  });
