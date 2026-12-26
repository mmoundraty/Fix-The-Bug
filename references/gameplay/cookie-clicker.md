# Cookie Clicker

The reference for cost curves, surprise events and offline rules.

## What it does
- Building price = base x 1.15^owned, rounded up; price doubles about every 5 purchases. [1]
- Base cost / base output per second [1]:
  - Cursor 15 / 0.1, Grandma 100 / 1, Farm 1,100 / 8, Mine 12,000 / 47
  - Factory 130,000 / 260, Bank 1.4M / 1,400, Temple 20M / 7,800
- So each tier costs roughly 7-14x the last but produces only 5-10x: payback stretches (150 s, 100 s, 138 s, 255 s, 500 s, 1000 s, 2560 s; computed from [1]).
- Golden cookie: appears every 300-900 s (average about 447 s), stays 13 s. [2]
  - Frenzy x7 output for 77 s (~40%), Lucky instant payout (~40%), Click Frenzy x777 clicks for 13 s (~3%). [2]
- Prestige = cube root of all-time cookies / 10^12; each level +1% output, additive. [3]
- Offline (PC): 5% of output for 1 hour, then 0.5%; upgrades raise it to 75% and extend the window to over 5 days. Mobile: 100%, unlimited. [3]

## Why it works
- Three horizons at once: next click, next building, next upgrade/ascension.
- The next purchase is always visible and nearly affordable.
- Golden cookies reward watching the screen without punishing absence.
- Offline quality is itself an upgrade path.

## What we take (our proposals)
- Cost growth 1.15 per owned agent of a type; 1.07-1.10 for cheap, frequently bought tool levels.
- Payback time for a new tier: ~1-2 min early, rising to 30-60 min late.
- "Hotfix request" golden event: every 3-8 min, on screen 13 s, pays 5-15 min of income or x7 income for ~60 s. Only during active play.
- Always show the next locked item as a silhouette with its price.
- Offline: start at 50% for 2 h; office upgrades raise to 100% and 12 h. Harsher than this (5%) is too punishing for a short web game (judgement).
- Prestige ("sell the company"): cube or square root of lifetime earnings, so doubling the bonus needs a much longer run.

## What we deliberately do differently
- Clicking is skilled, tactile work, not a counter. Never reward autoclicking.
- Far fewer generators (6-8 agent types), each visibly doing something on screen.
- No 0.1/s starts: first income arrives as a chunk when the first bug is fixed.

## Look at
- https://orteil.dashnet.org/cookieclicker/ (from general knowledge, not opened)
- https://cookieclicker.wiki.gg/wiki/Buildings

## Sources
1. https://cookieclicker.wiki.gg/wiki/Buildings
2. https://cookieclicker.wiki.gg/wiki/Golden_Cookie
3. https://cookieclicker.wiki.gg/wiki/Prestige
