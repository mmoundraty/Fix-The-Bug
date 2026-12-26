# PowerWash Simulator

Our closest reference for "scrubbing is the fun part".

## What it does
- Career of 38 main jobs plus bonus jobs; no timers or enemies in the core mode. Challenge mode (water/time limits) is separate. [1][2]
- Progress bars show how much dirt is left on the level and on each object. [1]
- A button highlights remaining dirt. TAB flashes it (yellow in a 2021 developer post; a review says orange); duration was lengthened in update 0.4. [3]
- A part completes at an invisible "close enough" threshold and plays a "ding" (review, seen via search). [3]
- Thresholds were patched repeatedly: finishing too early feels wrong, too late means pixel-hunting. Very faint dirt was removed from the threshold problem in 0.4. [3]
- Money is paid when a specific item/area is fully cleaned; a Details tab lists every part and its payout. [4]
- Four nozzles differ in power and width; soaps are surface-specific (PCMag called soap poorly implemented). [1]
- One guide's early prices: starter washer $250, Turbo nozzle $15, Long extension $50, Soap nozzle $75, Urban X U2 $900 (edition unclear, unverified against game). [4]
- Design director: "Satisfying" is the word heard most in feedback; no time limits or threats on purpose. A crouch option helps players spot hidden dirt. [2]

## Why it works
- Cause and effect are instant: the spray leaves a visible clean path (spray result is immediate [2]).
- Two nested goals: the part under the cursor (seconds) and the whole job (tens of minutes). Payout per part gives a reward beat every minute or so (cadence: from general knowledge, not verified).
- The picture itself is the progress bar; the before/after contrast is the reward (from general knowledge, not verified).
- Forgiving completion removes the worst part of cleaning, the last 2 percent.

## What we take (our proposals, tune in playtest)
- Every file is split into named parts (function blocks). Each part has its own meter, payout and "ding".
- Auto-complete a part at 97% of corruption pixels/cells removed, then sweep the rest away with a 300-400 ms wipe. Never require 100%.
- Ignore residue below ~10% opacity when counting coverage.
- "Sonar" key (Space or TAB): remaining corruption pulses for 1.5 s. Offer it automatically after 10 s with no progress.
- List parts and payouts in the project's file tree, so the tree doubles as the job sheet.
- Tools differ by width versus strength (wide soft brush, narrow strong beam), matching the corruption type.
- Pay per part, plus a completion bonus on delivery.

## What we deliberately do differently
- Sessions are short: a part takes 5-20 s, a first-hour project 2-4 min. PowerWash jobs are far longer.
- Scrubbing is one of ~15 verbs, not the whole game.
- No first-person camera; the whole file is visible or one scroll away, so nothing hides behind geometry.
- Later, agents do the scrubbing and the player watches the clean paths appear.

## Look at
- https://store.steampowered.com/app/1290000/PowerWash_Simulator/ (URL from general knowledge, not opened)
- https://80.lv/articles/level-design-of-powerwash-simulator
- https://kotaku.com/powerwash-sim-devs-on-making-cleaning-fun-advanced-cro-1847319502

## Sources
1. https://en.wikipedia.org/wiki/PowerWash_Simulator
2. https://kotaku.com/powerwash-sim-devs-on-making-cleaning-fun-advanced-cro-1847319502
3. Search results (GameSpot review, SteamDB patch notes): https://gamespot.com/reviews/powerwash-simulator-review-filthy-rich/1900-6417923/ , https://steamdb.info/patchnotes/9120847
4. Search results: https://gamerant.com/powerwash-simulator-beginner-tips/ and community guides listed in ../sources.md
