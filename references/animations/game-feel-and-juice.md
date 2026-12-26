# Game feel and juice

## What it does
- "Juice it or lose it" (Jonasson and Purho, 2012) upgrades a plain block breaker with feedback effects. [1]
- "The art of screenshake" (Nijman, Vlambeer, 2013) adds about 30 small tweaks to a dull shooter; a fan recreation lists muzzle flash, bigger bullets, permanence, camera lerp, screen shake, hit pause, recoil, knockback. [2]
- Swink defines game feel as real-time control of virtual objects, emphasised by polish. [3]
- NN/g durations: most UI animation 100-500 ms; simple feedback ~100 ms; large entrances 200-300 ms; 400 ms only for big travel; past 500 ms drags. Exits shorter than entrances (300 in, 200-250 out). Ease-out for most, ease-in for exits, avoid linear. [4]
- Squash and stretch keeps volume constant; a pressed button is the squash; anticipation signals what comes next. [5]
- Snap guides objects into place and conveys weight and friction. [6]

## Why it works
- Response confirms the player's action; permanence shows their effect on the world (debris that stays).

## What we take (our proposals; see snap-timeline.svg)
| Event | Feedback | Time |
|---|---|---|
| Hover | lift 2 px, glow | 80 ms |
| Grab | scale 1.08, tilt, shadow | 100 ms |
| Snap | ease-out-back, 8% overshoot, squash, spark, click | 180 ms |
| Hit pause on snap | freeze piece | 40-60 ms |
| Part clean | white sweep, ding, "+$" pops | 400 ms |
| Test light | one per 150 ms, rising note | ~1 s total |
| Delivery | build boots, confetti, coins fly to counter | 2-3 s, skippable |
| Rare bug | dim, 2-4 px shake, slow-mo 300 ms | once |

- Permanence: flecks fall and collect at the bottom of the editor until the part completes.
- Scale reward to rarity; if everything shakes, nothing does.
- The software preview restores gradually: broken app thumbnail regains colour, buttons and motion as parts are fixed. This is our main emotional beat.
- Shake only on heavy events, max 4 px, under 200 ms.

## Reduced motion and safety
- WCAG 2.3.1 (level A): no more than three flashes in any one second. [7] Applies to glitch effects and combos.
- Honour prefers-reduced-motion: swap shake, parallax and big travel for fades; keep colour and sound feedback. [8]
- Also give an in-game toggle (web.dev; Xbox and Steam guidance cover shake). [8]
- WCAG 2.3.3 (animation from interactions) is level AAA. [8]

## What we deliberately do differently
- Less shake and flash than a shooter: players read text in our playfield.
- No animation ever blocks the next input.

## Look at
- https://gdcvault.com/play/1016789/Juice-It-or-Lose
- https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects

## Sources
1. Search results: https://gdcvault.com/play/1016789/Juice-It-or-Lose
2. Search results: the two Vlambeer links above
3. https://en.wikipedia.org/wiki/Game_feel
4. https://nngroup.com/articles/animation-duration
5. Search results: https://ixdf.org/literature/article/ui-animation-how-to-apply-disney-s-12-principles-of-animation-to-ui-design
6. https://www.gamedeveloper.com/design/the-methodical-catharsis-of-tidying-in-a-little-to-the-left
7. https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
8. Search results: https://web.dev/learn/accessibility/motion , https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/105
