'use client';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { Bench } from '@/features/debugging/bench';
import { BUGS, BUG_TYPES, type BugType } from '@/game/config/bugs';
import { CONTRACTS, type ContractKey } from '@/game/config/contracts';
import { EFFECTS, EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { puzzleFor } from '@/game/puzzles';
import type { EquipmentTiers } from '@/game/puzzles/types';
import { createRng } from '@/game/rng';
import { audio } from '@/lib/audio';
import { attachFx } from '@/lib/fx';
import { COMPACT, useMedia } from '@/lib/use-media';

export function MinigameLab({ type, difficulty, seed, gear, product, room }: { type: BugType; difficulty: number; seed: number; gear: number; product: ContractKey; room?: number }) {
  const compact = useMedia(COMPACT);
  const [mounted, setMounted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [verdict, setVerdict] = useState('');
  const [started] = useState(() => Date.now());
  const puzzle = puzzleFor(type);
  const spec = useMemo(() => puzzle.generate(createRng(seed), difficulty, CONTRACTS[product].words), [puzzle, seed, difficulty, product]);
  const equipment = useMemo(() => Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, Math.min(gear, EQUIPMENT[k].tiers.length - 1)])) as EquipmentTiers, [gear]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- puzzles only render in the browser
    setMounted(true);
    const wake = () => audio.unlock();
    window.addEventListener('pointerdown', wake);
    return () => window.removeEventListener('pointerdown', wake);
  }, []);
  const link = (over: object) => `/lab/minigames?${new URLSearchParams(Object.entries({ type, d: difficulty, seed, gear, key: product, ...over }).map(([k, v]) => [k, String(v)]))}`;
  const solved = (answer: unknown) => {
    const parsed = puzzle.solution.safeParse(answer);
    const right = parsed.success && puzzle.validate(spec, parsed.data);
    setVerdict(`${right ? 'valid' : 'INVALID'} after ${((Date.now() - started) / 1000).toFixed(1)}s, server minimum ${(puzzle.minMs(spec, equipment) / 1000).toFixed(1)}s, par ${(BUGS[type].parSeconds * (1 + (difficulty - 1) * 0.25)).toFixed(0)}s`);
  };
  if (!mounted) return null;
  return (
    <main className="h-dvh overflow-auto bg-bay">
      <nav className="flex flex-wrap gap-1 p-2">
        {BUG_TYPES.map((t) => <a key={t} href={link({ type: t })} className={`keycap keycap-sm ${t === type ? '' : 'keycap-dark'}`}><Icon name={`bug_${t}`} size={16} />{t}</a>)}
        {[1, 2, 3, 4, 5].map((d) => <a key={d} href={link({ d })} className={`keycap keycap-sm ${d === difficulty ? 'keycap-fix' : 'keycap-dark'}`}>d{d}</a>)}
        <a href={link({ seed: seed + 1 })} className="keycap keycap-sm">seed {seed} +1</a>
        <a href={link({ gear: gear ? 0 : 3 })} className="keycap keycap-sm keycap-ai">gear {gear}, assist {EFFECTS.assist[equipment.refactor_tool]}</a>
        <output className="hud p-2 text-sm" data-verdict>{Math.round(progress * 100)}% {verdict}</output>
      </nav>
      <div className="flex flex-col" style={{ height: room }}>
        <Bench type={type} spec={spec} equipment={equipment} compact={compact} solved={verdict !== ''} onProgress={setProgress} onSolve={solved} />
      </div>
      <canvas ref={attachFx} className="pointer-events-none fixed inset-0 z-50" />
    </main>
  );
}
