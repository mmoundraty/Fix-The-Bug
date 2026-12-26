// Every mechanic, every difficulty, many seeds: always solvable, never trivially accepted, always readable.
import { describe, expect, it } from 'vitest';
import { BUG_TYPES } from '@/game/config/bugs';
import { CONTRACTS, CONTRACT_KEYS } from '@/game/config/contracts';
import { EQUIPMENT_KEYS } from '@/game/config/equipment';
import { puzzleFor } from '@/game/puzzles';
import type { EquipmentTiers } from '@/game/puzzles/types';
import { createRng } from '@/game/rng';

const bare = Object.fromEntries(EQUIPMENT_KEYS.map((k) => [k, 0])) as EquipmentTiers;
const SEEDS = 60;

describe.each(BUG_TYPES)('%s', (type) => {
  const puzzle = puzzleFor(type);
  const each = (check: (spec: unknown, difficulty: number, seed: number) => void) => {
    for (let difficulty = 1; difficulty <= 5; difficulty++)
      for (let seed = 1; seed <= SEEDS; seed++) {
        const { words } = CONTRACTS[CONTRACT_KEYS[seed % CONTRACT_KEYS.length]!];
        check(puzzle.generate(createRng(seed * 7919), difficulty, words), difficulty, seed);
      }
  };

  it('is always solvable, and the answer survives the trip to the server', () => {
    each((spec) => {
      const parsed = puzzle.solution.safeParse(JSON.parse(JSON.stringify(puzzle.solve(spec))));
      expect(parsed.success && puzzle.validate(spec, parsed.data)).toBe(true);
    });
  });
  it('generates the same puzzle from the same seed', () => {
    each((spec, difficulty, seed) => {
      const { words } = CONTRACTS[CONTRACT_KEYS[seed % CONTRACT_KEYS.length]!];
      expect(puzzle.generate(createRng(seed * 7919), difficulty, words)).toEqual(spec);
    });
  });
  it('refuses nonsense without crashing', () => {
    each((spec) => {
      for (const junk of [null, undefined, 0, -1, 1e9, '', 'x', [], {}, [null], [[]], { ok: false }, { cleared: 0.5 }, { cleared: 2 }, Array(5000).fill(0)]) {
        const parsed = puzzle.solution.safeParse(junk);
        if (parsed.success) expect(puzzle.validate(spec, parsed.data), JSON.stringify(junk)?.slice(0, 60)).toBe(false);
      }
    });
  });
  it('shows code that fits on a phone', () => {
    each((spec, _d, seed) => {
      const { before, after } = puzzle.code(spec, CONTRACTS[CONTRACT_KEYS[seed % CONTRACT_KEYS.length]!].words);
      for (const line of [...before, ...after]) expect(line.length, line).toBeLessThanOrEqual(62);
      expect(after.length).toBeGreaterThan(0);
      expect(Math.max(before.length, after.length)).toBeLessThanOrEqual(26);
    });
  });
  it('asks for a humanly possible minimum time', () => {
    each((spec) => {
      const ms = puzzle.minMs(spec, bare);
      expect(ms).toBeGreaterThanOrEqual(0);
      expect(ms).toBeLessThanOrEqual(6000);
    });
  });
});
