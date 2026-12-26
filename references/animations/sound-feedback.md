# Sound feedback

## What it does
- Semitone step = playback rate x 2^(1/12) (about 1.06); N steps = 1.06^N. Raise it along a chain to convey chain length. [1]
- Small random pitch changes reduce repetition. [1]
- Peggle raises peg-hit pitch with each hit in a shot [2]; Peggle 2 plays ascending scales that follow the music's harmony; Peggle Blast built its peg notes from 5 wav files. [2]
- Unpacking: 14,000+ audio files with per-surface variants. [3]
- A Little to the Left: material sounds for handling, musical sounds for achievements. [4]
- Listening fatigue comes from repetition, density and lack of rest, not only volume. [5]
- Offer separate volume or mute for effects, speech and music. [6]
- Browsers: create or resume AudioContext inside a user gesture; give users controls; use AudioParam ramps for timing. [7]

## Why it works
- Rising pitch is a progress bar for the ears.
- A distinct completion sound lets players stop checking the meter.

## What we take (our proposals)
- Combo ladder on a major pentatonic: semitones 0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24; hold at the top. Reset after 3 s idle. Pentatonic choice is from general knowledge, not verified.
- Random jitter: +/-3% pitch and +/-2 dB on handling sounds; no jitter on ladder notes or completion dings, which must be recognisable.
- 3-5 variants per high-frequency action.
- Scrub loop: filtered noise whose gain and cutoff follow pointer speed and dirt under the brush; silent on clean areas. That silence tells the player where to go.
- Hierarchy (loudness/length): tick < snap < part ding < test pass < delivery fanfare (max ~2 s).
- Limit voices: max 1 of the same sound per 50 ms, 8 voices total.
- Agent sounds at about -12 dB versus the player's; merge many agent completions into one soft chime per second.
- Ramp gains over 5-20 ms to avoid clicks.
- Sliders: music, effects, ambient; remember the mute. Resume audio on the first pointer-down, which is also the first scrub.
- Never carry information by sound alone.
- Synthesise with Web Audio: no files, no licences.

## What we deliberately do differently
- No constant keyboard clatter or notification spam from dozens of agents.
- Music is sparse and low so effects lead.

## Look at / listen
- https://www.audiogang.org/peggle2-sonic-joy/
- https://audiokinetic.com/ja/blog/peggle-blast-peg-hits-and-the-music-system
- https://gdcvault.com/play/1027728/-Unpacking-The-Fun-Behind

## Sources
1. https://gamedeveloper.com/audio/the-power-of-pitch-shifting
2. Search results: https://patents.google.com/patent/US8128476 and the audiogang/audiokinetic posts above
3. Search result: https://kotaku.com/hit-puzzle-game-unpacking-features-14-000-audio-fil-1848000220
4. https://www.gamedeveloper.com/design/the-methodical-catharsis-of-tidying-in-a-little-to-the-left
5. Search results: https://creatorsoundspro.com/the-coming-audio-fatigue-problem-in-modern-games
6. Search result: https://gameaccessibilityguidelines.com/provide-separate-volume-controls-or-mutes-for-effects-speech-and-background-music/
7. https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices
