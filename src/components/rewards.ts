// Turns what the server says happened into coins, notes and floating numbers. Never the other way round.
import { BUGS } from '@/game/config/bugs';
import { ACHIEVEMENTS, type AchievementKey } from '@/game/config/achievements';
import { COSMETICS } from '@/game/config/office';
import type { Contract, GameEvent, Snapshot } from '@/game/types';
import { audio, ladder } from '@/lib/audio';
import { money } from '@/lib/format';
import { fx } from '@/lib/fx';
import { bugKey, onEvents, toast, useGame } from '@/stores/game';

const hud = (name: string) => document.querySelector(`[data-hud="${name}"]`);

/** Where a repaired bug is on screen, if it is. */
function place(contracts: readonly Contract[], contractId: string, bugId: string): DOMRect | null {
  const contract = contracts.find((c) => c.id === contractId);
  const bug = contract?.bugs.find((b) => b.id === bugId);
  const el = contract && bug && document.querySelector(`[data-bug="${bugKey(contract, bug)}"]`);
  const box = el?.getBoundingClientRect();
  return box && box.bottom > 60 && box.top < window.innerHeight - 60 ? box : null;
}

function pay(x: number, y: number, amount: number, coins: number) {
  fx.floater(x, y, `+${money(amount)}`);
  fx.collect(x, y, hud('money'), {
    count: coins,
    onArrive: (i) => i < 5 && audio.sfx('coin', { pitch: ladder(i), gain: 0.8 }),
  });
}

function celebrate(e: GameEvent, after: Snapshot, before: Snapshot): void {
  switch (e.type) {
    case 'repaired': {
      const box = place([...after.contracts, ...before.contracts], e.contractId, e.bugId);
      if (e.by !== 'player') {
        const agent = after.agents.find((a) => a.id === e.by);
        if (box) {
          fx.floater(box.left + Math.min(420, box.width * 0.5), box.top + box.height / 2, `${agent?.name ?? 'Agent'} +${money(e.money)}`, 'var(--color-ai)');
          fx.burst(box.left + 60, box.top + box.height / 2, { colors: ['#9d92ff', '#d8d3ff'], count: 10 });
        }
        audio.sfx('agent_done', { gain: box ? 0.7 : 0.35 });
        return;
      }
      const x = box ? box.left + Math.min(460, box.width * 0.55) : window.innerWidth / 2;
      const y = box ? box.top + Math.min(box.height / 2, 120) : window.innerHeight / 2;
      pay(x, y, e.money, e.bonus ? 4 : 7);
      fx.collect(x, y, hud('xp'), { count: 4, color: '#58b0ff' });
      if (e.combo > 1) audio.sfx('combo', { pitch: ladder(Math.min(9, e.combo - 2)), gain: 0.6 });
      if (e.bonus) toast(`Batch repair: ${BUGS[e.bug].name.toLowerCase()} patched too`, 'good');
      return;
    }
    case 'money':
      if (e.reason === 'critter') return; // paid where it was squashed
      if (e.reason === 'last_week') toast(`Last week's rewards were still on the table: +${money(e.amount)}`, 'gold', { icon: 'trophy' });
      return pay(window.innerWidth / 2, window.innerHeight / 2, e.amount, 12);
    case 'delivered': {
      // An open receipt pays out by itself.
      const shown = useGame.getState().receipt?.result === e;
      const agent = after.agents.find((a) => a.id === e.by);
      if (e.by !== 'player') toast(`${agent?.name ?? 'The pipeline'} shipped a project: +${money(e.total)}`, 'ai');
      else if (!shown) toast(`Delivered: +${money(e.total)}`, 'good');
      if (shown) return;
      fx.collect(window.innerWidth / 2, window.innerHeight - 90, hud('money'), { count: 10, onArrive: (i) => i < 4 && audio.sfx('coin', { pitch: ladder(i), gain: 0.6 }) });
      return;
    }
    case 'revealed':
      audio.sfx('sonar');
      return toast(`Found ${e.bugIds.length} hidden ${e.bugIds.length === 1 ? 'bug' : 'bugs'}`, 'bad');
    case 'achievement': {
      const def = ACHIEVEMENTS[e.key as AchievementKey];
      audio.sfx('achievement');
      return toast(def.name, 'gold', { title: 'cosmetic' in def ? `Achievement. Yours to keep: ${COSMETICS[def.cosmetic].name.toLowerCase()}` : 'Achievement', icon: 'trophy' });
    }
    case 'agent_trouble': {
      const agent = after.agents.find((a) => a.id === e.agentId);
      if (!agent) return;
      if (e.kind === 'review') return audio.sfx('agent_review');
      if (e.kind === 'regression') {
        audio.sfx('agent_fail');
        return toast(`${agent.name} broke something while fixing something`, 'bad');
      }
      if (e.kind === 'fail') audio.sfx('agent_fail', { gain: 0.5 });
    }
  }
}

export const attachRewards = (): (() => void) =>
  onEvents((events, { snapshot }, before) => {
    // A long absence arrives as one report instead of a thousand coins. Last week's rewards are not in it.
    const away = events.some((e) => e.type === 'away');
    for (const e of events) if (!away || e.type === 'money') celebrate(e, snapshot, before);
  });
