import { expect, it } from 'vitest';
import { compact, duration } from '@/lib/format';

it('keeps big numbers to three digits and never rounds up into the next unit', () => {
  const seen = [0, 950, 12_400, 99_999, 100_000, 999_499, 999_999, 1_254_000, 9_999_999, 99_990_000, 1e12, 1e24].map(compact);
  expect(seen).toEqual(['0', '950', '12,400', '99,999', '100K', '999K', '1.00M', '1.25M', '10.0M', '100M', '1.00T', '1000000Qi']);
});

it('writes durations the way people say them', () => {
  expect([0, 45_000, 60_000, 200_000, 7_500_000, 3 * 86_400_000].map(duration)).toEqual(['0s', '45s', '1m', '3m 20s', '2h 05m', '3 days']);
});
