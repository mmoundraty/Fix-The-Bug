import { GameLoader } from '@/components/game-loader';
import { currentAccount } from '@/server/auth';
import { peek } from '@/server/game';

export default async function Page() {
  const account = await currentAccount();
  const initial = account && (await peek(account.userId));
  return <GameLoader initial={initial} account={account && { email: account.email, isGuest: account.isGuest }} />;
}
