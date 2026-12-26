import type { EquipmentTiers } from '@/game/puzzles/types';

export interface MinigameProps<Spec, Solution> {
  spec: Spec;
  /** Owned tiers. Look effects up in EFFECTS: `magnet[equipment.mouse]` scales snap distance, `assist[equipment.refactor_tool]` is how many pieces start solved. */
  equipment: EquipmentTiers;
  /** The surface is narrow (a phone): keep touch targets at least 40px and stack instead of shrinking. */
  compact: boolean;
  /** Visible progress, 0..1. Call it whenever a piece lands or is lost. */
  onProgress: (value: number) => void;
  /**
   * Call exactly once, the moment the last piece is right. The reward starts immediately, so play the "it works
   * now" animation after calling this; the surface stays on screen for OUTRO_MS more.
   */
  onSolve: (solution: Solution) => void;
}

/** How long a solved minigame stays visible to show the thing working. */
export const OUTRO_MS = 1100;
