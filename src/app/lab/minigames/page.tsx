import { BUG_TYPES, type BugType } from '@/game/config/bugs';
import { CONTRACT_KEYS, type ContractKey } from '@/game/config/contracts';
import { MinigameLab } from './lab';

/** One mechanic at a time: /lab/minigames?type=duplicate&d=3&seed=7&gear=0&key=weather. With room=190 it is seen through a pane that low. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  return (
    <MinigameLab
      type={BUG_TYPES.includes(q.type as BugType) ? (q.type as BugType) : 'corruption'}
      difficulty={Number(q.d) || 1}
      seed={Number(q.seed) || 1}
      gear={Number(q.gear) || 0}
      product={CONTRACT_KEYS.includes(q.key as ContractKey) ? (q.key as ContractKey) : 'todo'}
      room={Number(q.room) || undefined}
    />
  );
}
