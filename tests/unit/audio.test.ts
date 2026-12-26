// What can be checked without ears: nothing throws, tuned sounds stay in the scale, pacing holds, every recording has a source.
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { audio, ladder, type LoopName, type SfxName } from '@/lib/audio';
import { admit, TAKES, type Pace } from '@/lib/audio/engine';
import { CHORDS, newMotif, rework, TUNE } from '@/lib/audio/music';
import { SFX, staircase } from '@/lib/audio/sfx';

const inScale = (semitones: number) => [0, 2, 4, 7, 9].includes(((semitones % 12) + 12) % 12);
const NAMES = Object.keys(SFX) as SfxName[];

describe('without Web Audio', () => {
  afterEach(() => vi.unstubAllGlobals());
  const useEverything = () => {
    audio.unlock();
    audio.setVolumes({ music: 1, sfx: 0, ui: Number.NaN });
    audio.setScene('workspace');
    audio.setClarity(0.4);
    for (const name of NAMES) audio.sfx(name, { pitch: 3, gain: 2, pan: -4, variant: 9 });
    for (const name of ['scrub', 'beam', 'weld', 'leak', 'run'] satisfies LoopName[]) {
      const loop = audio.loop(name);
      loop.set(1);
      loop.stop();
      loop.set(1);
      loop.stop();
    }
  };
  it('is silent on the server', () => expect(useEverything).not.toThrow());
  it('is silent in a browser that has none', () => {
    vi.stubGlobal('window', {});
    expect(useEverything).not.toThrow();
  });
});

describe('tuning', () => {
  it('climbs a pentatonic ladder', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 10].map(ladder)).toEqual([0, 2, 4, 7, 9, 12, 14, 24]);
  });
  it('never sets a tuned sound loose', () => {
    for (const name of ['part_clean', 'file_clean', 'test_pass', 'all_green', 'combo', 'coin'] as const) expect(SFX[name].loose).toBeUndefined();
  });
  it('keeps every chord voice and every tune note in the scale of the combos', () => {
    for (const chord of Object.values(CHORDS)) expect(chord.voices.every(inScale)).toBe(true);
    expect(TUNE.every(inScale)).toBe(true);
    let motif = newMotif();
    for (let i = 0; i < 200; i++) {
      expect(motif.every((rung) => rung === null || TUNE[rung] !== undefined)).toBe(true);
      motif = rework(motif);
    }
  });
  it('lets a combo rise for ever without getting shrill, louder or out of tune', () => {
    for (const crest of [0, 12])
      for (let step = 0; step < 60; step++) {
        const parts = staircase(ladder(step), crest);
        for (const [semitones] of parts) {
          expect(inScale(semitones)).toBe(true);
          expect(semitones).toBeLessThan(crest + 12);
        }
        expect(parts.reduce((sum, [, level]) => sum + level ** 2, 0)).toBeCloseTo(1);
      }
  });
});

describe('pacing', () => {
  const fresh = (): Pace => ({ next: 0, heat: 0, heard: 0 });
  it('thins a flood to one start per gap', () => {
    const pace = fresh();
    const starts = Array.from({ length: 200 }, (_, i) => admit(pace, 1 + i / 200, 0.05)).filter((t) => t !== undefined);
    expect(starts.length).toBeGreaterThan(15);
    expect(starts.length).toBeLessThanOrEqual(20);
  });
  it('turns a pile-up into a run and drops what would come too late', () => {
    const pace = fresh();
    const starts = Array.from({ length: 5 }, () => admit(pace, 1, 0.045, 0.1));
    expect(starts.map((t) => t?.toFixed(3))).toEqual(['1.000', '1.045', '1.090', undefined, undefined]);
  });
  it('remembers how busy a sound was, and forgives after a rest', () => {
    const pace = fresh();
    for (let t = 1; t < 6; t += 0.1) admit(pace, t, 0.05);
    expect(pace.heat).toBeGreaterThan(10);
    admit(pace, 20, 0.05);
    expect(pace.heat).toBeLessThan(1.2);
  });
});

describe('recordings', () => {
  const dir = 'public/audio';
  const files = fs.readdirSync(dir).sort();
  it('has every take the code plays, and nothing else', () => {
    const wanted = Object.entries(TAKES).flatMap(([group, [takes]]) => Array.from({ length: takes }, (_, i) => `${group}-${i + 1}.wav`));
    expect(files).toEqual(wanted.sort());
  });
  it('stays small and plain enough for every browser', () => {
    let total = 0;
    for (const file of files) {
      const data = fs.readFileSync(`${dir}/${file}`);
      total += data.length;
      expect([data.toString('latin1', 0, 4), data.readUInt16LE(20), data.readUInt16LE(22), data.readUInt32LE(24), data.readUInt16LE(34)], file).toEqual(['RIFF', 1, 1, 44100, 16]);
    }
    expect(total).toBeLessThan(600_000);
  });
  it('names a source and a licence for each one', () => {
    const rows = fs.readFileSync('docs/AUDIO_DIRECTION.md', 'utf8').split('\n').filter((line) => line.startsWith('|'));
    for (const file of files) {
      const row = rows.find((line) => line.includes(`\`${file.replace('.wav', '')}\``));
      expect(row, file).toMatch(/https:\/\/.*CC0/);
    }
  });
});
