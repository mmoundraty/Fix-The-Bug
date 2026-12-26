# Game design

**One sentence:** PowerWash Simulator inside a code editor that slowly grows into an idle company.

**The moment that matters:** something broken becomes whole. The code clears up, the client's product in the corner
heals with it, and the tests turn green.

## Pillars
1. **Hands first.** Every kind of bug is a different physical action. Nothing is solved by pressing "fix".
2. **Progress you can see.** Code, product preview and health bar all change with each repair, never ahead of it.
3. **Automation is earned.** Intern, then specialists, automatic delivery, automatic intake, orchestrator. Each step removes a chore.
4. **Hands stay useful.** A repair by hand pays more, pushes every running agent job seven seconds ahead and returns compute tokens.
5. **No punishment.** No timers that take things away, no fail states, wrong moves spring back.

## The loop
Pick a contract → open a broken file → repair bugs → run the tests, which may reveal hidden bugs → deliver → get paid →
buy a tool or hire someone → pick a harder contract.

## What always gives the player a next goal
The sticky note in the corner names the nearest worthwhile thing (`src/features/progression/goal.ts`). Behind it are levels,
offices, mastery stars, weekly challenges, reputation, trophies and personal records.

## Decisions worth knowing
- **Custom editor instead of Monaco.** Monaco owns the pointer, the text layer and scrolling. Scrubbing, falling
  characters and benches between lines need all three, and players never type code. It would also add megabytes to the first load.
- **No animation library.** Pieces follow the pointer through transforms written straight to the element, and the browser's own
  animation API covers the rest. The suggested Motion package had nothing left to do, so it is not installed.
- **2D isometric SVG for the office.** It scales, themes and costs nothing when still. 3D would add weight and no play.
- **Guests by default.** The first scrub happens before any account exists. An email can be added later.
