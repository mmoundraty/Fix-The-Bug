'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { CONTRACTS, type ContractKey } from '@/game/config/contracts';
import { hashSeed } from '@/game/rng';
import { prefersReducedMotion, unseen } from '@/lib/motion';
import { agentPlatform, enterprise, operatingSystem } from './corporate';
import { cast, clean, REPAIRS, STAGGER, StageContext, WaveContext, type Product } from './kit';
import { ecommerce, mobileApp, multiplayerGame } from './launch';
import { inventory, restaurant, weather } from './local';
import { chatbot, cloud, social } from './network';
import s from './preview.module.css';
import { calculator, personalSite, todo } from './starter';

export interface AppPreviewProps {
  app: ContractKey;
  /** Whose product it is: an index into the contract's list of clients. */
  client?: number;
  /** 0 = completely broken, 1 = finished and running. Changes in small steps as bugs are fixed. */
  health: number;
  /** Decides which parts break and how, so two calculators never look broken in the same way. */
  seed: number;
  /** When false, no idle animation runs (used for thumbnails and off-screen previews). */
  live?: boolean;
  className?: string;
}

export const PRODUCTS: Record<ContractKey, (client: number) => Product> = {
  calculator,
  personal_site: personalSite,
  todo,
  weather,
  restaurant,
  inventory,
  mobile_app: mobileApp,
  multiplayer_game: multiplayerGame,
  ecommerce,
  social,
  chatbot,
  cloud,
  agent_platform: agentPlatform,
  operating_system: operatingSystem,
  enterprise,
};

/** The client's product, drawn as a 360x270 SVG that heals as the code does. */
export function AppPreview({ app, client = 0, health, seed, live = true, className }: AppPreviewProps) {
  const product = PRODUCTS[app](client);
  const working = Math.min(1, Math.max(0, health || 0));
  // The epsilon keeps 0.3 * 10 from rounding down to two repairs.
  const healed = Math.floor(working * product.parts.length * REPAIRS + 1e-6);
  return (
    <svg viewBox="0 0 360 270" className={className} role="img" aria-label={`${CONTRACTS[app].name}, ${Math.floor(working * 100 + 1e-6)}% working`}>
      {/* The seed is mixed with the product, so that two contracts with the same seed do not break alike. */}
      <Art key={`${app} ${client} ${seed}`} product={product} seed={hashSeed(app, seed)} healed={healed} live={live} />
    </svg>
  );
}

/** Health creeps up many times a second while the player scrubs. React only gets past this memo when a repair is due. */
const Art = memo(function Art({ product, seed, healed, live }: { product: Product; seed: number; healed: number; live: boolean }) {
  const { parts, art } = product;
  const stage = useMemo(() => ({ fates: cast(product, seed), seed, words: product.words, clean: clean(product.colors) }), [product, seed]);
  const [wave, setWave] = useState({ healed, from: healed });
  if (wave.healed !== healed) setWave({ healed, from: wave.healed });

  // The finale starts when the last part has landed, not when its bug was fixed.
  const all = parts.length * REPAIRS;
  const whole = healed === all;
  const [landed, setLanded] = useState(whole);
  useEffect(() => {
    if (whole === landed) return;
    const timer = setTimeout(() => setLanded(whole), whole ? (wave.healed - wave.from) * STAGGER + 450 : 0);
    return () => clearTimeout(timer);
  }, [whole, landed, wave]);
  const finished = whole && landed;

  // Now and then a broken part jerks. A timer, because an endless CSS loop here repaints the whole screen on every frame.
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!live || whole) return;
    const timer = setInterval(() => {
      const loose = svg.current!.querySelectorAll(`.${s.broken}[data-twitch]`);
      if (!loose.length || unseen(svg.current) || prefersReducedMotion()) return;
      const jerk = [[3, -1], [0, 0], [-3, 2], [0, 0], [1, -3], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px,${y}px)`, easing: 'steps(1)' }));
      loose[Math.floor(Math.random() * loose.length)]!.animate(jerk, { duration: 400, composite: 'add' });
    }, 1300);
    return () => clearInterval(timer);
  }, [live, whole]);
  return (
    // A frame of its own, so that fallen parts are clipped even when the container is not 4:3.
    <svg
      ref={svg}
      width={360}
      height={270}
      className={`${s.root} ${live ? s.live : s.still} ${finished ? '' : s.unfinished}`}
      style={stage.clean}
    >
      <rect width={360} height={270} fill="#0a0d16" />
      <StageContext value={stage}>
        <WaveContext value={wave}>{art}</WaveContext>
      </StageContext>
      {finished && wave.from < all && <path className={s.shine} d="M-190 270L-40 0H10L-140 270zM-120 270L30 0H45L-105 270z" />}
    </svg>
  );
});
