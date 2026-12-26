# Idle and automation math

## What it does (published formulas)
- Next cost = base x r^owned; production = base_output x owned x multipliers. [1]
- Buy n at once: base x r^owned x (r^n - 1) / (r - 1). [1]
- Max affordable: floor( log_r( money x (r - 1) / (base x r^owned) + 1 ) ). [1]
- AdVenture Capitalist first business: r = 1.07, base cost 4, 1.67/s; income x2 at 25 and 50 owned. [1]
- Exponential cost versus polynomial production: progress is fast early, then stalls, which is the cue to prestige. [1]
- Derivative Clicker: cost 5 x 1.1^n based on number *purchased*; each purchase also boosts its tier by 0.05%. [2]
- Prestige formulas [3]:
  - AdVenture Capitalist: 150 x sqrt(lifetime / 10^15); doubling needs 3-4x previous run.
  - Cookie Clicker: cbrt(lifetime / 10^12); doubling needs about 8x.
  - Realm Grinder: (sqrt(1 + 8 x best / 10^12) - 1) / 2; about 4x.
  - Egg, Inc.: (run / 10^6)^0.14; about 128x. Offline limited to 2 h.
- Idle games on Kongregate rank among its best for retention; no lose states, short check-ins pay. Pecorella questions punishing offline caps and suggests exponential growth as a soft cap. [4]

## Why it works
- Each purchase is a clear, affordable, permanent gain.
- Multiplier thresholds (25, 50) create sharp jumps and short goals.
- Returning to a pile of money is a reward for coming back.

## What we take (our proposals)
- Put all economy numbers in one data file and simulate a full run headless in a test; assert time-to-each-unlock.
- Agent cost r = 1.15; upgrade cost r = 1.07-1.10. Milestones at 10/25/50 of a type: x2 with a celebration.
- Include "Buy 1 / 10 / Max" using the closed forms above.
- Vary multipliers so the newest agent is not always the best buy. [1]
- Offline = the same rate function x efficiency x min(elapsed, cap). Compute in one step, never tick-by-tick.
- Compute offline from server timestamps, clamp negative elapsed to 0.
- Welcome-back panel: time away, money, bugs fixed by each agent, one "Collect" button.
- Offline never loses anything: no missed deadlines, no failed contracts.
- Save plateau-breaking prestige for after the autonomous company.

## Pacing targets (our proposal, no source; see first-session-timeline.svg)
| Moment | Target |
|---|---|
| First corruption removed | under 10 s |
| First bug fixed + money | under 45 s |
| First project delivered | under 3 min |
| First upgrade bought | 3-4 min |
| First agent hired | 10-12 min |
| Something new unlocks | every 2-5 min in hour one |

## What we deliberately do differently
- Active hand-fixing should earn clearly more (2-5x) than one early agent.
- Keep numbers small and readable early; K/M suffixes only after 10,000.

## Look at
- https://gamedeveloper.com/design/the-math-of-idle-games-part-i
- https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260
- https://www.kongregate.com/pages/quest-for-progress-the-math-of-idle-games

## Sources
1. https://gamedeveloper.com/design/the-math-of-idle-games-part-i
2. https://gamedeveloper.com/disciplines/the-math-of-idle-games-part-ii
3. https://gamedeveloper.com/design/the-math-of-idle-games-part-iii
4. https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260 (partial text)
