import { commandSchema } from '@/game/engine/schema';
import { currentAccount } from '@/server/auth';
import { runCommand } from '@/server/game';
import { fail, handle, readBody } from '@/server/http';
import { commandAllowed } from '@/server/limits';

export const POST = (request: Request) =>
  handle(async () => {
    const command = await readBody(request, commandSchema);
    if (command instanceof Response) return command;
    const account = await currentAccount();
    if (!account) return fail(401, 'signed_out', 'Start a game first.');
    if (!commandAllowed(account.userId)) return fail(429, 'slow_down', 'Too many requests.', 1000);
    return Response.json(await runCommand(account.userId, command));
  });
