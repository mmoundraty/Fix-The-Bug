'use client';
import { AGENTS } from '@/game/config/agents';
import { FEATURES } from '@/game/config/levels';
import { audio } from '@/lib/audio';
import { send, useGame } from '@/stores/game';
import css from './team.module.css';

/** What the team may do without asking. Each switch appears once there is somebody to do it. */
export function Switches() {
  const { player, agents, equipment } = useGame((s) => s.snap);
  const has = (type: keyof typeof AGENTS) => agents.some((a) => a.type === type);
  const lead = has('orchestrator');
  const all = [
    { key: 'autoApprove', name: 'Approve patches for me', text: 'Quicker, but a bad patch slips through now and then.', on: player.level >= FEATURES.autoApprove && agents.length > 0 },
    { key: 'autoDeliver', name: 'Deliver finished contracts', text: 'As soon as every test is green.', on: lead || (equipment.pipeline > 0 && has('tester')) },
    { key: 'autoAccept', name: 'Take new contracts', text: 'Fills empty screens with the best-paid offer.', on: lead || (equipment.pipeline > 1 && has('tester')) },
  ] as const;
  const shown = all.filter((s) => s.on);
  if (!shown.length) return null;
  return (
    <section aria-label="Automation">
      <header className={css.heading}><h2 className="hud">Without asking you</h2></header>
      <ul className={css.switches}>
        {shown.map(({ key, name, text }) => (
          <li key={key}>
            <button
              type="button" role="switch" aria-checked={player[key]} className={css.switch}
              onClick={() => {
                audio.sfx('swap');
                void send({ type: 'automation', [key]: !player[key] });
              }}
            >
              <i />
              <span><b>{name}</b><small>{text}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
