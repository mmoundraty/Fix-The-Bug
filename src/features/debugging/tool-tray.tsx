'use client';
import { useEffect, useEffectEvent, useState } from 'react';
import { Icon } from '@/components/icons';
import { EFFECTS } from '@/game/config/equipment';
import type { Contract } from '@/game/types';
import { audio } from '@/lib/audio';
import { meantForOthers } from '@/lib/keys';
import { isFixed, send, useGame } from '@/stores/game';
import { HEADS, type Head, SONAR_EVENT, headsFor, useTool } from './tools';
import css from './workspace.module.css';

const NAMES: Record<Head, string> = { round: 'Eraser', fan: 'Fan sweep', pulse: 'Pulse charge', beam: 'Purge beam' };

/** Scrubber heads and the scanner. Appears once there is something to choose from. */
export function ToolTray({ contract }: { contract: Contract }) {
  const { scrubber, scanner } = useGame((s) => s.snap.equipment);
  const fileIndex = useGame((s) => s.fileIndex);
  const pending = useGame((s) => s.pending);
  const head = useTool((s) => s.head);
  const [cooling, setCooling] = useState(0);
  const heads = headsFor(scrubber);
  const dirt = contract.bugs.some((b) => b.type === 'corruption' && b.fileIndex === fileIndex && !isFixed({ pending }, contract, b));
  const beginner = contract.kind === 'tutorial';

  const pick = (next: Head) => {
    if (!heads.includes(next)) return;
    useTool.setState({ head: next });
    audio.sfx('select_tool');
  };
  const scan = () => {
    if (cooling) return;
    audio.sfx('sonar');
    window.dispatchEvent(new Event(SONAR_EVENT));
    if (scanner >= 2) void send({ type: 'scan', contractId: contract.id, fileIndex }, { quiet: true });
    setCooling(Date.now());
  };
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => setCooling(0), EFFECTS.scanCooldownMs[scanner]);
    return () => clearTimeout(t);
  }, [cooling, scanner]);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || (e.target as Element).closest?.('button') || meantForOthers(e)) return;
    if (e.key === ' ') {
      e.preventDefault();
      scan();
    }
    const slot = Number(e.key);
    if (dirt && slot >= 1 && slot <= 4) pick(HEADS[slot - 1]!);
  });
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (beginner) return null;
  return (
    <div className={css.tray} role="toolbar" aria-label="Tools">
      {dirt && heads.length > 1 &&
        heads.map((h, i) => (
          <button key={h} type="button" className={css.tool} aria-pressed={head === h} title={NAMES[h]} aria-label={NAMES[h]} onClick={() => pick(h)}>
            <Icon name={`brush_${h}`} size={24} />
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      <button type="button" className={css.tool} onClick={scan} disabled={cooling > 0} aria-label="Scan" title={scanner >= 2 ? 'Scan for dirt and hidden bugs (Space)' : 'Light up the dirt that is left (Space)'}>
        <Icon name="sonar" size={24} />
        {cooling > 0 && <span key={cooling} className={css.cool} style={{ animationDuration: `${EFFECTS.scanCooldownMs[scanner]}ms` }} />}
      </button>
    </div>
  );
}
