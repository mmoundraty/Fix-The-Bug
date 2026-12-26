# Other cleaning and restoration games

## What it does

### Unpacking (Witch Beam)
- No meters, scores or ratings: the team felt they made a peaceful activity feel judged. [1]
- Placement is only validated once the boxes are empty, generously, with no lasting penalty. [1]
- Friction comes from small situational limits (a shelf too small, drawers that need rotating). [1]
- Over 14,000 .wav files; items recorded with multiple place/pickup variants per surface, because shared sounds broke immersion. [2]

### A Little to the Left
- Every click makes the object grow, lift and tilt, to show it can move; neighbours react to surface and material. [3]
- Snapping is the most-used feedback device: it replaces grids and HUD, and the snap motion suggests weight and friction. [3]
- Everyday material sounds for handling; more musical sounds for achievements and transitions. [3]
- Each object generally has a single action. The prototype's top complaint was not knowing where things go. [3]
- A "Let It Be" skip lets players pass a puzzle; hints are hand-drawn solutions under scribbles. [4]

### House Flipper
- Job progress is a bar at the side; when it becomes a "complete" option, you are done. A perk reveals leftover dirt on the mini-map; missed spots are a common complaint. [5]

### Viscera Cleanup Detail
- Janitor premise, mop and bucket, no prescribed win; physics gives the mess weight (and was not planned). [6]

### Crime Scene Cleaner
- A "cleaner's sense" highlights things (walkthrough: Q highlights blood and trash); perks and tool upgrades (stronger lamps, power washer); a mode removes hints. 98% positive of 16,137 English reviews. [7]

## Why it works
- Handling feels physical before it is correct or wrong.
- Absence of failure lets players stay in flow.
- A "sense" button turns hunting into a choice instead of a chore.

## What we take (our proposals)
- Pick-up state on every draggable: scale 1.08, 3-6 degree tilt, drop shadow, within 100 ms.
- Magnetic snap: inside ~24 px of a valid slot the piece leans toward it; release snaps with 8% overshoot. See ../animations/snap-timeline.svg.
- Wrong drop: piece springs back, soft dull knock. No red X, no money loss on early tiers.
- One verb per bug type, shown by the object's shape (a bracket looks like it needs a slot).
- 3+ sound variants per action per material (metal brackets, glassy data shards, rubbery spaghetti).
- Musical sounds only for completions; handling sounds stay non-musical.
- "Skip / hand to an agent" after ~45 s stuck.
- Tool upgrades include a lamp/scanner that widens the sonar.

## What we deliberately do differently
- We do show meters and money: an incremental game needs legible growth. Keep them off the workspace centre.
- Restoration must end in function: after cleaning, tests run and the software visibly boots. None of these games has a "now it works" beat (from general knowledge, not verified).
- Dark corruption is stylised glitch, never gore.

## Look at
- https://store.steampowered.com/app/1040200/Crime_Scene_Cleaner/
- https://store.steampowered.com/app/246900/Viscera_Cleanup_Detail/
- https://www.gamedeveloper.com/design/the-methodical-catharsis-of-tidying-in-a-little-to-the-left
- https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley

## Sources
1. https://gamedeveloper.com/design/unpacking---witch-beam
2. Search results: https://kotaku.com/hit-puzzle-game-unpacking-features-14-000-audio-fil-1848000220 and the Audiokinetic post above
3. https://www.gamedeveloper.com/design/the-methodical-catharsis-of-tidying-in-a-little-to-the-left
4. Search results: https://shacknews.com/article/131634/a-little-to-the-left-developer-on-building-puzzles-with-kitty-cats
5. Search results (guides): https://www.trueachievements.com/game/House-Flipper/walkthrough/2
6. Search results: https://techraptor.net/content/indie-interview-viscera-cleanup-detail
7. https://store.steampowered.com/app/1040200/Crime_Scene_Cleaner/ and walkthrough search results
