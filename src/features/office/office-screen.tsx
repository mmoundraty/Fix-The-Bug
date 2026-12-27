'use client';
import { useEffect, useMemo, useState } from 'react';
import { agentMood } from '@/features/agents/phase';
import { type OfficeHotspot, OfficeScene } from '@/features/office/scene';
import { AGENTS } from '@/game/config/agents';
import { FEATURES } from '@/game/config/levels';
import { canTakeOffer } from '@/game/engine/world';
import { audio } from '@/lib/audio';
import { activeContracts, goTo, openOverlay, serverNow, useGame } from '@/stores/game';

export function OfficeScreen() {
  const snap = useGame((s) => s.snap);
  const { player, equipment, settings } = snap;
  const offer = canTakeOffer(snap);
  const moods = useMoods();
  const agents = useMemo(() => snap.agents.map((a) => ({ id: a.id, type: a.type, seed: a.seed, name: a.name, mood: moods[a.id] ?? ('idle' as const) })), [snap.agents, moods]);
  const busy = activeContracts({ snap }).length;
  const hotspots = useMemo(() => {
    const all: { id: OfficeHotspot; label: string; badge?: string }[] = [
      { id: 'desk', label: busy ? 'Get to work' : 'Your desk' },
      { id: 'contracts', label: 'Contracts', badge: offer ? '!' : undefined },
    ];
    if (player.level >= FEATURES.shop) all.push({ id: 'shop', label: 'Shop' });
    if (player.level >= AGENTS.intern.unlockLevel) all.push({ id: 'team', label: 'Team' });
    if (player.level >= 2) all.push({ id: 'career', label: 'Career' });
    return all;
  }, [busy, offer, player.level]);
  return (
    <main className="relative h-full min-h-0 overflow-hidden bg-void">
      <OfficeScene
        tier={player.officeTier} equipment={equipment} agents={agents} decor={settings.decor} hotspots={hotspots} className="h-full w-full"
        onSelect={(id) => {
          audio.sfx('press');
          if (id === 'desk') busy ? goTo('workspace') : openOverlay('contracts');
          else openOverlay(id);
        }}
        onAgent={(agentId) => openOverlay('team', agentId)}
      />
    </main>
  );
}

/** Everyone's mood, checked twice a second but only passed on when somebody's actually changes. */
function useMoods() {
  const read = () => {
    const { agents, jobs } = useGame.getState().snap;
    const now = serverNow();
    return Object.fromEntries(agents.map((a) => [a.id, agentMood(a, jobs, now)]));
  };
  const [moods, setMoods] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      const next = read();
      setMoods((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    }, 500);
    return () => clearInterval(timer);
  }, []);
  return moods;
}
