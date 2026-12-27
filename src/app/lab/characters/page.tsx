'use client';
// Dev-only contact sheet for the icons and the agents. Look here after touching either.
import { ICONS, Icon, type IconName } from '@/components/icons';
import { AgentAvatar, AgentSprite, type AgentMood } from '@/features/agents/avatar';
import { AGENTS, AGENT_TYPES } from '@/game/config/agents';

const MOODS: AgentMood[] = ['idle', 'searching', 'investigating', 'planning', 'repairing', 'testing', 'review', 'happy', 'sad', 'sleeping'];

export default function Page() {
  return (
    <main className="h-full overflow-auto p-4">
      <section id="lineup" className="flex w-[1380px] flex-wrap items-end gap-2 bg-deck p-3">
        {AGENT_TYPES.map((type, i) => (
          <figure key={type} className="text-center">
            <svg viewBox="-34 -76 68 80" overflow="visible" width={262} height={308}>
              <AgentSprite type={type} seed={i + 1} />
            </svg>
            <figcaption className="label">{AGENTS[type].name}</figcaption>
          </figure>
        ))}
      </section>
      {/* Every type must still be itself as a plain black shape. */}
      <section id="silhouettes" className="mt-4 flex w-[1380px] items-end gap-1 bg-key p-3">
        {AGENT_TYPES.map((type, i) => (
          <svg key={type} viewBox="-34 -76 68 80" overflow="visible" width={130} height={153} style={{ filter: 'brightness(0)' }}>
            <AgentSprite type={type} seed={i + 1} />
          </svg>
        ))}
      </section>
      {AGENT_TYPES.map((type) => (
        <section key={type} id={type} className="mt-4 w-[1380px] bg-deck p-3">
          <h2 className="hud mb-2">{AGENTS[type].name}</h2>
          <div className="grid grid-cols-10 gap-1">
            {MOODS.map((mood, i) => (
              <figure key={mood} className="text-center">
                <svg viewBox="-34 -76 68 80" overflow="visible" width={132} height={155}>
                  <AgentSprite type={type} seed={i + 1} mood={mood} />
                </svg>
                <figcaption className="label">{mood}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
      <section id="seeds" className="mt-4 w-[1380px] bg-deck p-3">
        <h2 className="hud mb-2">Twelve individuals of each</h2>
        {AGENT_TYPES.map((type) => (
          <div key={type} className="flex gap-2">
            {MOODS.concat('idle', 'idle').map((_, seed) => (
              <svg key={seed} viewBox="-34 -76 68 80" overflow="visible" width={82} height={96}>
                <AgentSprite type={type} seed={seed} />
              </svg>
            ))}
          </div>
        ))}
      </section>
      {([160, 96, 48, 32, 28] as const).map((size, n) => (
        <section key={size} id={`p${size}`} className="mt-4 w-fit bg-deck p-3">
          <h2 className="hud mb-2">Portraits at {size} px, one mood per column</h2>
          {AGENT_TYPES.map((type) => (
            <div key={type} className="mb-1 flex gap-1">
              {MOODS.map((mood, i) => (
                <AgentAvatar key={mood} type={type} seed={i + n} mood={mood} size={size} className="shrink-0 bg-bay" />
              ))}
            </div>
          ))}
        </section>
      ))}
      <section id="icons" className="mt-4 grid w-[1380px] grid-cols-8 gap-1">
        {(Object.keys(ICONS) as IconName[]).map((name) => (
          <div key={name} className="flex flex-col gap-2 bg-deck p-2">
            <div className="flex items-center gap-3">
              <Icon name={name} size={48} />
              <Icon name={name} size={24} />
              <Icon name={name} size={16} />
            </div>
            <span className="label">{name}</span>
          </div>
        ))}
      </section>
    </main>
  );
}
