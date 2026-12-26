# What makes browser games feel good

## What it does (portal data and rules)
- Under 100 ms feels instant; 1 s keeps flow; at 10 s attention drifts, so show something. [1]
- CrazyGames top titles: 80%+ of page visits become a play of 1+ minute, load under 10 s, build under 20 MB. Successful titles often reach 10+ min average play; strong day-1 retention is 10-15%. [2]
- Load time is measured up to the moment gameplay starts, not the loading screen. [1]
- Poki case: a 40 MB build, 29.5 s median load, 50% play conversion; rebuilt at 6 MB, 3.7 s, 72% conversion. [3]
- Skip splash, title and level-select screens for first-time players; start with easy wins; teach with images and gestures; load first stage first, the rest in the background. [4]
- Satisfying effects on each input matter more than heavy animation; bright, consistent art tends to do better; big UI that works with mouse, keyboard and touch. [3]
- A large share of Poki plays are on mobile; portrait support raises gameplay entry. [4]

## Why it works
- Nothing is invested yet, so every second of friction is a reason to leave. [3]

## What we take
- First visit drops straight into a filthy file with one bracket missing. No landing page, no login wall. Offer account/save-sync after the first delivery.
- Play as guest with local save, migrate to the account later.
- Budget: initial transfer under 3 MB, interactive under 3 s on broadband, under 5 s on mid phone (our targets, stricter than portal limits).
- Lazy-load office, shop, later minigames and music.
- Procedural/vector art and synthesised SFX keep weight near zero.
- Every pointer-down answers within one frame or two (under 100 ms), before any server round trip.
- Never block play on the network; save in the background.
- Autosave on every reward and on tab hide.
- Measure: time to first fix, share of visitors who fix one bug, average session length.

## What we deliberately do differently
- No ads, no interstitials, no login before fun.
- Desktop first for drag precision, but all verbs must work with touch.
- Portal limits are guides, not our ship bar; we are not necessarily publishing to a portal.

## Look at
- https://poki.com/blog/what-makes-high-quality-browser-game
- https://poki.com/blog/how-we-made-cannon-clash-load-fast-and-boosted-conversion
- https://docs.crazygames.com/resources/getting-to-the-first-frame/

## Sources
1. https://docs.crazygames.com/resources/getting-to-the-first-frame/
2. https://docs.crazygames.com/resources/basic-launch-metrics/
3. https://poki.com/blog/what-makes-high-quality-browser-game
4. https://developers.poki.com/guide/easy-access
