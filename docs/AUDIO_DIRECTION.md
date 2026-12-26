# Audio direction

Broken code sounds muffled, clean code sounds clear. Handling things sounds like real objects: keys, latches, paper, a stiff
brush. Succeeding sounds like music. Nothing buzzes, nothing scolds, and the brush, which is heard more than everything else
together, has to be as pleasant after ten minutes as after ten seconds.

Audition everything at `/lab/audio` (development only).

## One key

Everything tuned, music included, is in **D major pentatonic** (D E F# A B). Any reward can land on any chord at any moment
and still belong. Notes are counted in semitones from D5: `note(0)` is 587.33 Hz.

- `ladder(step)` gives the climbing steps 0 2 4 7 9 12 14 ... for combos, test lights and coins.
- A combo has no end, but hearing does. Past its `crest` a sound climbs an endless staircase: each step fades from its own
  pitch into the octave below, so the next one always sounds higher and nothing turns into a whistle.
- Tuned sounds are never varied at random. Handling sounds always are.

## Where things are

| File in `src/lib/audio` | Job |
|---|---|
| `types.ts` | The names. Components know nothing else |
| `index.ts` | The only door: `audio.sfx`, `loop`, `setVolumes`, `setScene`, `setClarity`, `unlock` |
| `engine.ts` | Buses, room, limiter, recordings, and `Voice`, the toolbox sounds are built from |
| `sfx.ts` | One recipe per sound |
| `loops.ts` | Brush, beam, torch, leak, running program |
| `music.ts` | The band |

Music, effects and interface each have a bus. They meet in a limiter and a soft clip, so no pile-up can distort. A bus at
volume 0 does no work, and neither does a hidden tab. Without Web Audio the game is silent and otherwise unaffected.

## Levels

Loudest 100 ms in LUFS with every slider at 1. Aim for these when changing something.

| | LUFS | Sounds |
|---|---|---|
| Big moments | -13 to -15 | `contract_done` `all_green` `file_clean` `level_up` `part_clean` |
| Clear feedback | -15 to -20 | `snap` `stamp` `squash` `weld_seal` `fling` `purchase` `achievement` `sonar` `test_pass` `test_fail` |
| Handling | -20 to -31 | `press` `swap` `lock` `connect` `type` `sort` `grab` `drop` `reject` `error` `combo` `coin` |
| Background | -30 to -38 | `agent_*` `scrub_pop` `slide` `hover` |
| Brush | -45 to -23 | follows the hand, about -29 in an ordinary stroke |
| Music | -23 | about -35 at its default volume, under the brush |

A slider value `v` is a gain of `v` squared. The mix is balanced for a new game's settings: music 0.5, effects 0.8, interface 0.6.

## Against fatigue

Each recipe in `sfx.ts` says how it behaves when it is asked for too often. These are the knobs to turn first.

- `gap`: shortest time between two starts. A range is drawn anew each time. `scrub_pop` is requested on almost every frame
  and heard about ten times a second at irregular moments, like popcorn and unlike a sewing machine.
- `tire`: steps back while it keeps repeating, and recovers within seconds.
- `wait`: may start slightly late, so three lines finished at once become a quick run. Later than that it is dropped, because
  a note that trails its light is worse than none.
- `loose`: a few percent of random pitch and loudness per hit. Recordings with several takes never repeat one directly.
- `duck`: music and loops step back for a moment. This is why a finished line can be quiet and still be heard over the brush.
- At most 24 effects sound at once.

## Loops

`loop.set(0..1)` may be called on every frame. Nodes are built at the first audible call.

| Loop | Rising intensity |
|---|---|
| `scrub` | Brighter, denser, slightly higher. Falls silent by itself 0.1 s after the last call, because a resting hand sends none |
| `beam` | The glow opens and more things melt in it |
| `weld` | More buzz and more spit |
| `leak` | Higher and louder, so sealing it is a relief |
| `run` | The machine's little pattern becomes clearer |

The textures are baked once, in lengths that share no common beat, so no pattern emerges.

## Music

It is composed while it plays: chords wander along a map, a short tune is reworked every two bars, replaced every eighth
phrase, and rests every fourth. `office` is slow and without drums. `workspace` is quicker and follows `setClarity`:

| Code health | What is heard |
|---|---|
| 0 | Muffled, wobbly tape and record crackle. Pad, bass, a stray note |
| from 0.1 | The electric piano comes in and the tune fills out |
| from 0.4 | A soft beat |
| from 0.5 | Kalimba figures |
| from 0.85 | Bells, and the filter is open |

Changes take a few seconds. The office ignores clarity. Notes are scheduled 1.2 s ahead on the audio clock.

## Adding a sound

1. Add the name to `types.ts`. TypeScript then asks for a recipe in `sfx.ts`.
2. Build it from `play` (a recording), `tone`, `bell`, `mallet`, `fm` and `hiss`. Physical things start with a recording,
   rewards with `bell` or `mallet` on a pentatonic note.
3. Compare its level with its neighbours on the sound board.
4. A new recording goes to `public/audio/<group>-<take>.wav` (mono, 16 bit, 44.1 kHz), into `TAKES` in `engine.ts`, and into the
   table below. `tests/unit/audio.test.ts` fails if one of the three is missing.

## Recordings: sources and licences

27 files, 430 KB, fetched after the first click. All are **CC0 1.0** (public domain dedication): commercial use and changes are
allowed and no credit is required. StarNinjas and Kenney appreciate one, so a line in the credits would be kind.

| File | Original | Pack and author | Source | Licence |
|---|---|---|---|---|
| `key-1` `key-2` `key-3` `key-4` | keypress-007, 030, 006, 017.wav | Keyboard Soundpack #1, unicaegames | https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes | CC0 |
| `thock-1` `thock-2` `clack-1` | click71, 72, 37.wav | 87 Clickety Clips, OwlishMedia | https://opengameart.org/content/87-clickety-clips | CC0 |
| `clack-2` `latch-3` | click.4, click.3.ogg | 10 Clicks and Switches, StarNinjas | https://opengameart.org/content/10-clicks-and-switches | CC0 |
| `latch-1` `latch-2` `squish-1` | lock_02, misc_01, creature_slime_03.ogg | 80 CC0 RPG SFX, rubberduck | https://opengameart.org/content/80-cc0-rpg-sfx | CC0 |
| `metal-1` `swap-1` `stamp-1` `stamp-2` `land-1` `paper-1` | metalLatch, metalClick, bookClose, bookPlace1, bookPlace2, bookFlip3.ogg | 50 RPG sound effects, Kenney | https://opengameart.org/content/50-rpg-sound-effects | CC0 |
| `card-1` `card-2` `knock-1` | card-slide-1, card-slide-8, die-throw-1.ogg | 54 Casino sound effects, Kenney | https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips | CC0 |
| `tick-1` `tick-2` | click_002, click_003.wav | Interface Sounds 1.0, Kenney | https://github.com/Calinou/kenney-interface-sounds | CC0 |
| `coin-1` `coin-2` `coin-3` `coins-1` | coinsounds011015.wav, from 13.45, 7.9, 10.0 and 12.8 s | coin sounds, syncopika | https://opengameart.org/content/coin-sounds | CC0 |

**Evidence.** Every item page listed CC0 when it was read on 2026-12-25. The three Kenney packs also carry a CC0 licence file, and
the unicaegames readme says "Free to use however you like". The other four downloads contain no licence file, so for them the
item page is the only evidence.

**Changes.** Mixed to mono, cut to the transient, rumble filtered out, faded, takes of one group matched in loudness.

Everything else, all music included, is synthesized by the code in this repository and has no outside source.

## Listening checklist

Levels, tuning, clicks, overload and cost can be measured, and were. Whether it is *nice* takes ears:

- [ ] Scrub for five minutes with music on. Does anything start to grate? Knobs: the `scrub` loop in `loops.ts`, `gap` and `tire` of `scrub_pop`.
- [ ] `snap`, ten times in a row. It is the most important single sound.
- [ ] `part_clean` and `test_pass`: a bell, not a beep?
- [ ] Hold `test_pass` on the sound board. The climb should feel endless, without an audible seam.
- [ ] `workspace` music at clarity 0, 0.5 and 1, a few minutes each. Muffled should be cosy, not seasick.
- [ ] `error` and `reject`: soft enough to hear often?
- [ ] Laptop speakers, a phone, headphones. `stamp`, `purchase` and `test_fail` carry much of their weight in the bass.
- [ ] Safari and Firefox. Everything was measured in Chrome.
