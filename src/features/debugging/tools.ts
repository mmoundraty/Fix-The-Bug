import { create } from 'zustand';

/** Scrubber heads in unlock order: owning scrubber tier 2 adds the fan, 3 the pulse, 4 the beam. */
export const HEADS = ['round', 'fan', 'pulse', 'beam'] as const;
export type Head = (typeof HEADS)[number];
export const headsFor = (scrubberTier: number): readonly Head[] => HEADS.slice(0, Math.max(1, scrubberTier));

export const useTool = create<{ head: Head }>(() => ({ head: 'round' }));

/** Lights up what is left. Surfaces listen on window. */
export const SONAR_EVENT = 'ftb:sonar';
