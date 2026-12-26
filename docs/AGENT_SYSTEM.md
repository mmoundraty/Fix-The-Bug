# Agents

Agents are a game simulation. No language model is involved anywhere.

**Who:** ten types in `src/game/config/agents.ts`, each with specialties, other bugs it can handle, speed, accuracy, context
(highest comfortable difficulty), token use and number of parallel jobs. Every hire also gets a name, a face and one small quirk.

**How work happens** (`src/game/engine/agents.ts`)
1. A free agent picks the first open bug it can handle. An orchestrator instead gives bugs to whoever is best at them.
2. The job stores start, end, tokens and a seed. Length = effort / speed. Tokens are paid up front and refunded if cancelled.
3. When time passes the end, the seed decides against accuracy, difficulty and specialty.
4. If tokens run short the team queues for compute, and who is first rotates.

**When it goes wrong:** needs longer, asks for a review, gives up, or rarely breaks something small (a regression). Each failed
try makes the next more likely to work, and a contract can hold at most two regressions, so nothing loops forever.

**What the player sees is the assignment.** Searching, investigating, planning, repairing and testing are phases of the stored
job's time span. Nothing is shown as repaired before the server says so.

**Steps to autonomy:** intern (level 4) → automatic patch approval (20) → automatic delivery (24) → automatic intake (35) →
orchestrator (50).

**Letting go.** Desks are limited, so an agent can leave for half of what they cost. Without this, early hires blocked the
desks for weeks in simulation.

**Away.** Agents work up to 2 to 14 hours at 50% to 100% speed depending on the night shift tier. Contracts never expire or fail.
Catching up stops after 5,000 simulated events; the rest is paid at the average rate.
