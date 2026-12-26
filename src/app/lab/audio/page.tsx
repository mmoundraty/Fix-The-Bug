'use client';
// Dev-only sound board: everything the game can play, through the same door the game uses. What to listen for: docs/AUDIO_DIRECTION.md.
import { useEffect, useRef, useState } from 'react';
import { audio, ladder, type LoopName, type MusicScene, type SfxName } from '@/lib/audio';
import { SFX } from '@/lib/audio/sfx';

const NAMES = Object.keys(SFX) as SfxName[];
/** The sound that opens each group, in the order of the recipes. */
const GROUPS: Partial<Record<SfxName, string>> = {
  hover: 'Interface',
  type: 'Hands',
  compile: 'Machines and tests',
  part_clean: 'Rewards',
  agent_start: 'The company',
};
const VARIANTS: Partial<Record<SfxName, string[]>> = {
  type: ['membrane', 'mechanical', 'backlit', 'macro'],
  select_tool: ['round', 'fan', 'pulse', 'beam'],
};
/** The game sends these up the ladder. */
const CLIMBS: SfxName[] = ['test_pass', 'part_clean', 'combo', 'coin'];
const LOOPS: LoopName[] = ['scrub', 'beam', 'weld', 'leak', 'run'];
const SCENES: MusicScene[] = ['off', 'office', 'workspace'];
/** A new game's settings. */
const VOLUMES = { music: 0.5, sfx: 0.8, ui: 0.6 };

function Slider({ name, start, onChange }: { name: string; start: number; onChange: (value: number) => void }) {
  return (
    <label className="hud flex items-center gap-3 text-sm text-ink-2">
      <span className="w-20">{name}</span>
      <input
        type="range"
        aria-label={name}
        min={0}
        max={1}
        step={0.01}
        defaultValue={start}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="w-48 accent-fix"
      />
    </label>
  );
}

export default function SoundBoard() {
  const [scene, setScene] = useState<MusicScene>('off');
  const force = useRef(1);
  const step = useRef(0);
  const repeat = useRef<ReturnType<typeof setInterval>>(undefined);
  const volumes = useRef(VOLUMES);
  const intensity = useRef<Partial<Record<LoopName, number>>>({});

  useEffect(() => {
    audio.unlock();
    const loops = LOOPS.map((name) => [name, audio.loop(name)] as const);
    let frame = 0;
    // On every frame, as the minigames do. Without that the brush falls silent by itself.
    const tick = () => {
      for (const [name, loop] of loops) loop.set(intensity.current[name] ?? 0);
      frame = requestAnimationFrame(tick);
    };
    tick();
    const release = () => clearInterval(repeat.current);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      release();
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      cancelAnimationFrame(frame);
      for (const [, loop] of loops) loop.stop();
      audio.setScene('off');
    };
  }, []);

  const play = (name: SfxName, variant: number) =>
    audio.sfx(name, { variant, gain: force.current, pitch: CLIMBS.includes(name) ? ladder(step.current++) : 0 });
  const press = (name: SfxName, variant: number) => {
    clearInterval(repeat.current);
    step.current = 0;
    play(name, variant);
    repeat.current = setInterval(() => play(name, variant), name === 'scrub_pop' ? 16 : 170);
  };

  return (
    <main className="h-full overflow-y-auto p-6">
      <h1 className="hud text-xl">Sound board</h1>
      <p className="mt-1 max-w-[70ch] text-sm text-ink-2">
        Hold a key to repeat its sound. {CLIMBS.map((n) => n.replace('_', ' ')).join(', ')} climb the ladder while held. Force 0.4 is how a finished line plays test pass.
      </p>

      <div className="mt-5 flex flex-wrap gap-x-12 gap-y-6">
        <section className="space-y-2">
          <h2 className="label">Volumes and force</h2>
          {(['music', 'sfx', 'ui'] as const).map((bus) => (
            <Slider key={bus} name={bus} start={VOLUMES[bus]} onChange={(v) => audio.setVolumes((volumes.current = { ...volumes.current, [bus]: v }))} />
          ))}
          <Slider name="force" start={1} onChange={(v) => (force.current = v)} />
        </section>
        <section className="space-y-2">
          <h2 className="label">Loops</h2>
          {LOOPS.map((name) => (
            <Slider key={name} name={name} start={0} onChange={(v) => (intensity.current[name] = v)} />
          ))}
        </section>
        <section className="space-y-3">
          <h2 className="label">Music</h2>
          <div className="flex gap-2">
            {SCENES.map((s) => (
              <button key={s} className={`keycap ${s === scene ? 'keycap-fix' : 'keycap-dark'}`} aria-pressed={s === scene} onClick={() => (audio.setScene(s), setScene(s))}>
                {s}
              </button>
            ))}
          </div>
          <Slider name="clarity" start={1} onChange={audio.setClarity} />
          <p className="label max-w-[34ch]">Clarity is code health. It takes a few seconds to follow, and only the workspace listens to it.</p>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-2 gap-y-3 pb-10">
        {NAMES.map((name) => (
          <div key={name} className="contents">
            {GROUPS[name] && <h2 className="label mt-3 w-full">{GROUPS[name]}</h2>}
            {(VARIANTS[name] ?? ['']).map((variant, i) => (
              <button
                key={variant}
                data-sfx={name}
                className="keycap"
                onPointerDown={(e) => e.button === 0 && press(name, i)}
                // Holding Enter repeats by itself.
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  if (!e.repeat) step.current = 0;
                  play(name, i);
                }}
              >
                {`${name.replaceAll('_', ' ')} ${variant}`}
              </button>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
