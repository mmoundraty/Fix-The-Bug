import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '@/features/contracts/preview';
import { cast, REPAIRS } from '@/features/contracts/preview/kit';
import { CONTRACT_KEYS, CONTRACTS } from '@/game/config/contracts';

describe('client previews', () => {
  it.each(CONTRACT_KEYS)('%s heals part by part for every client, headline last', (key) => {
    CONTRACTS[key].clients.forEach((_, client) => {
      const { parts, ...product } = PRODUCTS[key](client);
      const headline = parts.findIndex((p) => p.at === 1);
      for (let seed = 1; seed <= 50; seed++) {
        const ranks = cast({ parts, ...product }, seed).map((f) => f.rank);
        // No gaps and no doubles: every repair has exactly one part waiting for it.
        expect(ranks.toSorted((a, b) => a - b)).toEqual(ranks.map((_, i) => i));
        expect(ranks[headline]).toBe(parts.length - 1);
      }
      // Bugs differ in size, so repairs must outnumber them well for every fix to show.
      expect(parts.length * REPAIRS).toBeGreaterThanOrEqual(CONTRACTS[key].bugs[1] * 2);
    });
  });
});
