'use client';

// Dev sheet for the client products. Query: ?health=0.4&seed=7&client=1&app=weather&live=0&w=720
import { use, useEffect, useState } from 'react';
import { AppPreview, PRODUCTS } from '@/features/contracts/preview';
import { REPAIRS } from '@/features/contracts/preview/kit';
import { CONTRACT_KEYS, CONTRACTS, type ContractKey } from '@/game/config/contracts';

export default function PreviewLab({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = use(searchParams);
  const only = CONTRACT_KEYS.find((k) => k === query.app);
  const [health, setHealth] = useState(Number(query.health ?? 1));
  const [seed, setSeed] = useState(Number(query.seed ?? 1));
  const [client, setClient] = useState(Number(query.client ?? 0));
  const [live, setLive] = useState(query.live !== '0');
  const [playing, setPlaying] = useState(false);

  // Plays a whole contract: one bug fixed every 900 ms.
  const bugs = only ? CONTRACTS[only].bugs[1] : 12;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setHealth((h) => (h >= 1 ? 0 : Math.min(1, (Math.round(h * bugs) + 1) / bugs))), 900);
    return () => clearInterval(timer);
  }, [playing, bugs]);

  return (
    <main className="h-full overflow-y-auto p-4">
      <form className="sticky top-0 z-10 mb-4 flex items-center gap-5 bg-void py-2 text-sm" onSubmit={(e) => e.preventDefault()}>
        <label className="flex items-center gap-2">
          Health
          <input id="health" type="range" min={0} max={1} step={0.01} value={health} onChange={(e) => setHealth(Number(e.target.value))} className="w-72" />
          <span className="hud w-10">{Math.round(health * 100)}%</span>
        </label>
        <label className="flex items-center gap-2">
          Seed
          <input id="seed" type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} className="w-20 bg-bay px-2 py-1" />
        </label>
        <label className="flex items-center gap-2">
          Client
          <input id="client" type="number" min={0} value={client} onChange={(e) => setClient(Number(e.target.value))} className="w-14 bg-bay px-2 py-1" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Live
        </label>
        <button type="button" id="play" className="keycap keycap-sm" onClick={() => setPlaying(!playing)}>
          {playing ? 'Stop' : 'Fix bugs'}
        </button>
      </form>
      <div className={only ? '' : 'grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-6'}>
        {(only ? [only] : CONTRACT_KEYS).map((key) => (
          <Sheet key={key} app={key} client={client} health={health} seed={seed} live={live} width={Number(query.w ?? (only ? 960 : 360))} />
        ))}
      </div>
    </main>
  );
}

function Sheet({ app, client, health, seed, live, width }: { app: ContractKey; client: number; health: number; seed: number; live: boolean; width: number }) {
  const { parts } = PRODUCTS[app](client);
  const { clients } = CONTRACTS[app];
  return (
    <section style={{ width }}>
      <h2 className="mb-1 flex justify-between text-sm text-ink-2">
        {CONTRACTS[app].name}: {clients[client % clients.length]!.client}
        {/* Bugs differ in size, so repairs have to outnumber them well for every fix to show. */}
        <span className="hud">
          {parts.length} parts, {parts.length * REPAIRS} repairs, up to {CONTRACTS[app].bugs[1]} bugs
        </span>
      </h2>
      <AppPreview app={app} client={client} health={health} seed={seed} live={live} className="block w-full" />
      <div className="mt-1 grid grid-cols-2 gap-1">
        <AppPreview app={app} client={client} health={0} seed={seed} live={false} className="block w-full" />
        <AppPreview app={app} client={client} health={1} seed={seed} live={false} className="block w-full" />
      </div>
    </section>
  );
}
