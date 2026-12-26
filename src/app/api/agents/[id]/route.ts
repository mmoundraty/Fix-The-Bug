import { z } from 'zod';
import { currentAccount } from '@/server/auth';
import { agentHistory } from '@/server/game';
import { fail, handle } from '@/server/http';

export const GET = (_request: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) return fail(404, 'not_found', 'No such agent.');
    const account = await currentAccount();
    if (!account) return fail(401, 'signed_out', 'Start a game first.');
    return Response.json({ history: await agentHistory(account.userId, id.data) });
  });
