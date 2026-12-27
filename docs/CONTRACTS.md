# Contracts

Fifteen products (`src/game/config/contracts.ts`), from a calculator at level 1 to an enterprise system at level 90. Each has
its own preview and vocabulary, which is used to write the fictional code, and three clients with their own brief.

`planProject(contract)` turns a seed into files, bugs, difficulty and effort. It is a pure function, so an offer stores a seed
and the plan is recomputed when needed. Every bug's puzzle is generated together with its answer. Unit tests generate projects
across products and levels and solve every puzzle in them, so an unsolvable contract cannot be produced without a test failing.

**Twists:** legacy (more corruption), infested (more insects), undocumented (more hidden bugs), rush (bigger time bonus),
golden client (rare, 2.5x pay). One **daily contract** pays 1.6x; its product is drawn from
the player's three newest. It fits on top of a full desk.

The board holds three offers. Older products pay 12% less per tier below the player's best, so they stay worth taking.
Abandoning costs two reputation and nothing else.
