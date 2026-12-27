const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
/** 950, 12,400, 1.25M. Exact while numbers are small enough to care about. */
export function compact(n: number): string {
  if (Math.abs(n) < 100_000) return Math.round(n).toLocaleString('en-US');
  let i = 0;
  // Rounded first, or 999,999 would read as 1000K.
  n = Number(n.toPrecision(3));
  while (Math.abs(n) >= 1000 && i < UNITS.length - 1) (n /= 1000), i++;
  return n.toFixed(Math.abs(n) < 10 ? 2 : Math.abs(n) < 100 ? 1 : 0) + UNITS[i];
}
export const money = (n: number) => `$${compact(n)}`;
/** 45s, 3m 20s, 2h 05m, 3 days */
export function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${m}m`;
  if (m >= 48 * 60) return `${Math.round(m / 1440)} days`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
