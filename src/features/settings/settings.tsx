'use client';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@/components/sheet';
import type { Settings as Preferences } from '@/game/types';
import { audio } from '@/lib/audio';
import { openOverlay, send, toast, useGame } from '@/stores/game';
import { AccountForm } from './account';
import css from './settings.module.css';

const VOLUMES = [
  { key: 'music', name: 'Music' },
  { key: 'sfx', name: 'Repairs and tools' },
  { key: 'ui', name: 'Buttons and menus' },
] as const;
const MOTION: { value: Preferences['motion']; name: string }[] = [
  { value: 'auto', name: 'Same as my device' },
  { value: 'full', name: 'Full' },
  { value: 'reduced', name: 'Reduced' },
];
const KEYS: [string, string][] = [
  ['Enter', 'Next bug, run the tests, deliver'],
  ['Space', 'Scan the open file'],
  ['1 to 4', 'Change the scrubber head'],
  ['Any symbol', 'Snap it into the gap of a syntax error'],
  ['Esc', 'Close this screen'],
];

/** `account` opens the sheet at the sign-in form, for when the session ran out. */
export function Settings({ account = false }: { account?: boolean }) {
  return (
    <Sheet title="Settings" onClose={() => openOverlay(null)} className={css.settings}>
      <div className={css.column}>
        <section>
          <h2 className="hud">Sound</h2>
          {VOLUMES.map(({ key, name }) => <Fader key={key} id={key} name={name} />)}
        </section>
        <Motion />
        <section className={css.keys}>
          <h2 className="hud">Keyboard</h2>
          <dl>{KEYS.map(([key, does]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{does}</dd></div>)}</dl>
        </section>
      </div>
      <div className={css.column}>
        <Company />
        <AccountForm focus={account} />
      </div>
    </Sheet>
  );
}

function Fader({ id, name }: { id: 'music' | 'sfx' | 'ui'; name: string }) {
  const settings = useGame((s) => s.snap.settings);
  const [value, setValue] = useState(settings[id]);
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(save.current), []);
  const move = (next: number) => {
    setValue(next);
    // Heard at once; stored when the hand rests.
    audio.setVolumes({ ...useGame.getState().snap.settings, [id]: next });
    clearTimeout(save.current);
    save.current = setTimeout(() => {
      if (id !== 'music') audio.sfx(id === 'sfx' ? 'snap' : 'press');
      void send({ type: 'settings', settings: { [id]: next } });
    }, 250);
  };
  return (
    <label className={css.fader}>
      <span>{name}</span>
      <input type="range" min={0} max={1} step={0.05} value={value} style={{ '--v': value } as React.CSSProperties} onChange={(e) => move(e.currentTarget.valueAsNumber)} aria-valuetext={`${Math.round(value * 100)}%`} />
      <output>{value === 0 ? 'Off' : `${Math.round(value * 100)}%`}</output>
    </label>
  );
}

function Motion() {
  const motion = useGame((s) => s.snap.settings.motion);
  return (
    <fieldset className={css.motion}>
      <legend className="hud">Movement on screen</legend>
      {MOTION.map(({ value, name }) => (
        <label key={value} className={`keycap keycap-sm ${motion === value ? 'keycap-ai' : 'keycap-dark'}`}>
          <input type="radio" name="motion" className="sr-only" checked={motion === value} onChange={() => (audio.sfx('select_tool'), void send({ type: 'settings', settings: { motion: value } }))} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}

function Company() {
  const company = useGame((s) => s.snap.player.company);
  const [name, setName] = useState(company);
  const clean = name.trim();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || clean === company) return;
    if (await send({ type: 'rename', company: clean })) {
      audio.sfx('stamp');
      toast('The sign on the door has been repainted.', 'good');
    }
  };
  return (
    <section>
      <h2 className="hud">Your company</h2>
      <form onSubmit={save} className={css.name}>
        <input type="text" aria-label="Company name" value={name} maxLength={32} required autoComplete="organization" onChange={(e) => setName(e.currentTarget.value)} />
        <button type="submit" className="keycap" disabled={!clean || clean === company}>Rename</button>
      </form>
    </section>
  );
}
