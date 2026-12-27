# Agents

Agents are a game simulation. No language model is involved anywhere, no code is executed, and
no outside service is called or paid.

**Who:** ten types in `src/game/config/agents.ts`, each with specialties, other bugs it can handle, speed, accuracy, context
(highest comfortable difficulty), token use and number of parallel jobs. Every hire also gets a name, a face and one small quirk.

**How work happens** (`src/game/engine/agents.ts`)
1. A free agent takes an open bug of its own specialty, or else the first one it can handle. With an orchestrator, bugs are kept
   for whoever is best at them and the contract closest to finished comes first.
2. The job stores start, end, tokens and a seed. Length = effort / speed. Tokens are paid up front and refunded if cancelled,
   also when the contract is called off.
3. When time passes the end, the seed decides against accuracy, difficulty and specialty.
4. If tokens run short the team queues for compute, and who is first rotates with every job.
5. A job ends by itself, by the player opening its bug, by "Stop", a break, dismissal, or the contract leaving the desk. Nothing
   runs in the background: `settle` plays all of it forward the next time the player is loaded.

**Whose bug is it.** A bug the player opens is theirs for three minutes, and so is one whose agent was told to stop. After that
an agent may take it, even if the puzzle is still open. The player's answer still counts as long as the bug is not repaired.

**When it goes wrong:** needs longer, asks for a review, gives up, or rarely breaks something small (a regression). Each failed
try makes the next more likely to work, a contract can hold at most two regressions and a team at most six open reviews, so
nothing loops forever. A senior checks the uncertain patches of the others, an orchestrator those of everybody.

**Running the tests** is the testing agent's job. While none is at work, an orchestrator does it, slowly.

**What the player sees is the assignment.** Searching, investigating, planning, repairing and testing are phases of the stored
job's time span. Nothing is shown as repaired before the server says so.

**Steps to autonomy:** intern (level 4) → automatic patch approval (20) → automatic delivery (24) → automatic intake (35) →
orchestrator (50).

**Letting go.** Desks are limited, so an agent can leave for half of what they cost. Without this, early hires blocked the
desks for weeks in simulation.

**Away.** Agents work up to 2 to 14 hours at 50% to 100% speed depending on the night shift tier. Contracts never expire or fail.
Catching up stops after 5,000 simulated events; the rest is added at the average rate: money, XP, reputation, counters and what
the agents learn. Something new that a job or a delivery changes has to be listed there (`comeBack`).
