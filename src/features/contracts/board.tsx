'use client';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { Sheet } from '@/components/sheet';
import { BUGS } from '@/game/config/bugs';
import { ECONOMY, MODIFIERS } from '@/game/config/economy';
import { contractInfo, planProject } from '@/game/engine/project';
import { canTakeOffer, contractSlots, deskSpace } from '@/game/engine/world';
import type { Contract } from '@/game/types';
import { audio } from '@/lib/audio';
import { duration, money, plural } from '@/lib/format';
import { sleep } from '@/lib/sleep';
import { activeContracts, openContract, openOverlay, send, serverNow, shownHealth, useGame } from '@/stores/game';
import css from './board.module.css';
import { AppPreview } from './preview';

/** Broken products waiting for somebody to care. */
export function ContractBoard() {
  const snap = useGame((s) => s.snap);
  const active = activeContracts({ snap });
  const offers = snap.contracts.filter((c) => c.status === 'offered').sort((a, b) => Number(b.kind === 'daily') - Number(a.kind === 'daily') || a.slot - b.slot);
  const slots = contractSlots(snap);
  const free = active.length < slots;
  const daily = canTakeOffer(snap);
  /** Offers that carry a stamp but are not on the desk yet. They need their place there, too. */
  const [taken, setTaken] = useState<readonly string[]>([]);
  const onDesk = active.length + offers.filter((c) => taken.includes(c.id)).length;
  const accept = async (id: string) => {
    setTaken((all) => [...all, id]);
    audio.sfx('stamp');
    // The answer takes this card off the board, so the stamp comes first.
    if (await send({ type: 'accept', contractId: id }, { after: sleep(420) })) openContract(id);
    else setTaken((all) => all.filter((other) => other !== id));
  };
  return (
    <Sheet
      title="Contracts"
      onClose={() => openOverlay(null)}
      aside={<>
        <p className="flex-[1_1_9rem] text-sm text-ink-3">{free ? 'Pick your next client.' : daily ? 'Your desk is full, but today’s contract still fits.' : slots === 1 ? 'Finish the open job first, or add a monitor to run two at once.' : `Your ${slots} screens are full.`}</p>
        <Reroll />
      </>}
    >
      {active.length > 0 && (
        <ul className={css.active}>
          {active.map((c) => {
            const health = shownHealth({ pending: {}, partial: null }, c);
            return (
              <li key={c.id}>
                <AppPreview app={c.key} client={c.client} health={health} seed={c.seed} live={false} className="w-24 shrink-0" />
                <div className="min-w-0 flex-1">
                  <b className="hud block truncate">{contractInfo(c).name}</b>
                  <span className="text-sm text-ink-3">{c.green ? 'Ready to deliver' : plural(c.bugs.filter((b) => b.status !== 'fixed').length, 'bug') + ' left'}</span>
                  <span className={css.meter}><i style={{ width: `${health * 100}%` }} /></span>
                </div>
                <button type="button" className="keycap keycap-sm" onClick={() => openContract(c.id)}>Open</button>
                {c.kind !== 'tutorial' && <Abandon contract={c} />}
              </li>
            );
          })}
        </ul>
      )}
      <ul className={css.offers}>
        {offers.map((c) => <Offer key={c.id} contract={c} taken={taken.includes(c.id)} disabled={onDesk >= deskSpace(snap, c.kind)} onAccept={() => accept(c.id)} />)}
      </ul>
    </Sheet>
  );
}

function Offer({ contract, taken, disabled, onAccept }: { contract: Contract; taken: boolean; disabled: boolean; onAccept: () => void }) {
  const info = contractInfo(contract);
  const twist = contract.modifier && MODIFIERS[contract.modifier];
  const { types, difficulty } = useMemo(() => {
    const plan = planProject(contract);
    return {
      types: [...new Set(plan.bugs.filter((b) => !b.hidden).map((b) => b.type))].sort((a, b) => BUGS[a].unlockLevel - BUGS[b].unlockLevel),
      difficulty: Math.round(plan.bugs.reduce((sum, b) => sum + b.difficulty, 0) / plan.bugs.length),
    };
  }, [contract]);
  return (
    <li className={css.card} data-kind={contract.kind} data-twist={contract.modifier ?? undefined}>
      {(contract.kind === 'daily' || twist) && (
        <p className={css.ribbon}>{contract.kind === 'daily' ? 'Today only' : twist!.name}{twist && <small>{twist.text}</small>}</p>
      )}
      <div className={css.photo}><AppPreview app={contract.key} client={contract.client} health={ECONOMY.baseHealth} seed={contract.seed} live={false} className="block w-full" /></div>
      <h2 className="hud">{info.name}</h2>
      <p className={css.client}>{info.client}</p>
      <p className={css.quote}>{info.brief}</p>
      <ul className={css.types} aria-label="Bug types">
        {types.map((t) => <li key={t} title={BUGS[t].name} style={{ color: BUGS[t].color }}><Icon name={`bug_${t}`} size={20} title={BUGS[t].name} /></li>)}
      </ul>
      <dl className={css.facts}>
        <div><dt>Bugs</dt><dd>{contract.bugCount} in {plural(contract.fileCount, 'file')}</dd></div>
        <div><dt>Estimate</dt><dd>{duration(contract.parSeconds * 1000)}</dd></div>
        <div><dt>Test coverage</dt><dd>{Math.round((1 - contract.hiddenCount / contract.bugCount) * 100)}%</dd></div>
        <div><dt>Difficulty</dt><dd className={css.dots} aria-label={`${difficulty} of 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= difficulty || undefined} />)}</dd></div>
      </dl>
      <footer>
        <div className={css.pay}>
          <b>{money(contract.effort * contract.payRate)}</b>
          <span>{Math.round(contract.effort * contract.xpRate)} XP, {contract.rep} rep</span>
        </div>
        <button type="button" className="keycap keycap-fix" data-target="accept" disabled={disabled || taken} onClick={onAccept}>Take the job</button>
      </footer>
      {taken && <span className={css.stamp}>Accepted</span>}
    </li>
  );
}

function Reroll() {
  const at = useGame((s) => s.snap.player.rerolledAt);
  const hidden = useGame((s) => s.snap.player.stats.contracts < 2);
  const [, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  const wait = at === null ? 0 : at + ECONOMY.rerollCooldownMs - serverNow();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => tick((n) => n + 1), Math.min(1000, wait));
    return () => clearTimeout(t);
  });
  if (hidden) return null;
  const reroll = async () => {
    setBusy(true);
    audio.sfx('press');
    await send({ type: 'reroll' });
    setBusy(false);
  };
  return (
    <button type="button" className="keycap keycap-dark keycap-sm ml-auto" disabled={busy || wait > 0} onClick={reroll}>
      <Icon name="reset" size={16} />{wait > 0 ? duration(wait) : 'New offers'}
    </button>
  );
}

/** Walking away needs a second press. A double click is still the first. */
function Abandon({ contract }: { contract: Contract }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 2500);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <button type="button" className={`keycap keycap-sm ${sure ? 'keycap-err' : 'keycap-dark'}`} onClick={(e) => (sure && e.detail < 2 ? void send({ type: 'abandon', contractId: contract.id }) : setSure(true))}>
      {sure ? `Lose ${ECONOMY.abandonRepLoss} rep?` : 'Drop'}
    </button>
  );
}
