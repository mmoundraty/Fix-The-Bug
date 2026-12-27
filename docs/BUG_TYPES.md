# Bug types

Fifteen mechanics. Each one is a different thing to do with your hands, with its own look, sound and moment of
relief. The numbers (unlock level, par time, colour) live in `src/game/config/bugs.ts`.

## Rules every mechanic follows

**Play**
- The first touch does something. React on pointer-down, never after a server call.
- No fail state, no timer, no penalty. A wrong move springs back with a soft `reject` and shows why.
- Always solvable from any state the player can reach. A player can never be stuck.
- An average player takes about `parSeconds` at difficulty 1 and about 25% longer per difficulty step.
- Difficulty adds decisions, not chores: subtler decoys, interlocking pieces, one more thing to consider.
- Better tools help visibly. `EFFECTS.magnet[equipment.mouse]` multiplies every snap distance.
  `EFFECTS.assist[equipment.refactor_tool]` pieces start solved, but at least one is always left for the player.
- `onSolve` fires the instant the last piece is right. The "it works now" animation plays after it, within `OUTRO_MS`.

**Look**
- Physical objects you want to touch: thick, chunky, with an underside. The keycap is the reference.
- Broken is warm, rusty, misaligned, desaturated. Repaired is cool, crisp and green. The change is the reward.
- The bug's colour (`var(--tint)`) marks what belongs to the puzzle. Colour is never the only signal: use shape too.
- No paragraphs. The bench header already shows the name and one sentence. If a mechanic needs more, redesign it.
- The surface is 330 to 860 px wide and at most about 380 px tall (440 on phones). Touch targets are at least 40 px.
- On phones the code is only 180 to 300 px high, so a puzzle is rarely in sight as a whole. Whatever is dragged to the edge
  brings the rest along: `startDrag` does it, a mechanic with its own pointer handling calls `creep`.

**Feel**
- Dragging goes through `src/lib/drag.ts` and writes transforms to the element, never React state per frame.
- Pieces lift when grabbed, lean toward a target inside the snap distance, land in 130-200 ms with a small overshoot.
- Landing plays a sound and a small `fx.burst`. Sounds only through `audio.sfx` / `audio.loop`.
- Loops stop when solved, hidden or unmounted, and respect `prefersReducedMotion()`.
- Everything works from the keyboard: focusable pieces, arrow keys or Enter, sensible `aria-label`s.

**Trust**
- The puzzle module is pure. The server regenerates the same puzzle from the seed and runs `validate` on the answer, so
  `validate` checks the actual solution, never a flag.
- `minMs` is roughly a third of what a very fast human needs.
- `code()` returns 3 to 12 lines (corrupted code up to 19) that show the damage and the repair, written in the client's vocabulary.

## The mechanics

### Code corruption: scrub
Bit rot has grown over the code as a crust of rusty pixels. Hold and drag to wear it away: dark crust turns orange, thins and
pops off, and full-colour code appears beneath. Lines ring a rising note as they come clean. New scrubber heads change how it
is done: a wide fan, a pulse that blasts circles, a beam that melts anything. *Tougher:* thicker crust, larger blocks.

### Syntax error: snap in
A character has fallen out. Drag its keycap into the gap, or simply press that key on a real keyboard. The gap pulls when the
right piece comes near. *Tougher:* more gaps, more lookalike keycaps.

### Duplicate code: toss
The same block was pasted several times. The blocks are slabs of code stacked in a column. Grab an exact copy and fling it off
the side; it spins away and the stack drops together to close the hole. A lookalike that differs in one token boomerangs back
and flashes the difference. *Tougher:* more slabs, subtler lookalikes. *Relief:* the one original stands alone, straight and clean.

### Broken function: rewire
Function blocks with shaped outputs on one side and shaped inputs on the other. Pull a wire from an output; it sags like a
cable and clicks into the input with the same shape. Current starts to flow the moment both ends are in. *Tougher:* more wires,
more similar shapes, a decoy socket. *Relief:* data pulses through every wire and the result lights up.

### Infinite loop: break out
A process circles endlessly inside concentric rings. Each ring has a gap. Turn the rings, notch by notch, until all gaps line
up with the exit, and it shoots out. The loop's condition in the code changes live as the rings turn. *Tougher:* more rings,
rings that turn each other. *Relief:* the ball escapes and the rings spin down.

### UI bug: realign
A miniature of a real screen, slid apart. Drag pieces back onto their outlines and tap anything with the wrong colour until it
matches. It is a working preview: when it is whole, it behaves like an app. *Tougher:* overlaps, swapped neighbours, wrong
sizes. *Relief:* the screen comes alive.

### Memory leak: weld
Memory escapes as droplets from cracked joints between memory blocks. Press and hold a joint: it glows from dull red to white
and seals. Letting go at the brightest moment seals it early; holding on simply finishes it. *Tougher:* sealing one joint raises
the pressure and another starts to drip. *Relief:* the memory gauge sinks back to green and the pool drains.

### Runtime error: swap the part
A little machine takes something in, passes it through its parts and should produce what the client ordered. It runs, and
something goes wrong halfway. Watch where, pull out the faulty part and slot in the right one; it runs again. *Tougher:* more
parts, more than one faulty, replacements that are nearly right. *Relief:* the machine runs end to end and the order comes out.

### Test failure: tune
Failing checks, each with a needle outside its green zone. Scrub the numbers in the code left and right and watch the needles
follow. *Tougher:* one number moves several needles. *Relief:* the lights turn green one by one.

### Spaghetti code: untangle
Knots joined by strands, all crossing each other. Drag the knots until no two strands cross; a strand turns from sauce red to
clean blue the moment it is free. *Tougher:* more knots and strands. *Relief:* the graph relaxes into a tidy layout by itself.

### Bad data: sort
A pile of records and a few labelled columns: number, text, date, yes or no. Flick each record toward its column. *Tougher:* more columns,
trick records (a number in quotes is text). *Relief:* the columns square up into a neat table.

### Bottleneck: widen
Packets travel through stages and pile up in front of the slow one. Workers can be moved between stages: take them from where
they are idle. Throughput is shown live. *Tougher:* more stages, different speeds, fewer spare workers. *Relief:* the jam bursts
and traffic runs at full speed.

### Broken dependency: reconnect
Packages with shaped connectors, like chunky dominoes, and a chain with holes in it. Every joint has to match on both sides.
*Tougher:* a package fits several holes, but only one arrangement works for all. *Relief:* power runs along the chain and the app at the end
switches on.

### Race condition: reorder
Lanes of tasks on a shared timeline. Two tasks that use the same thing at the same time spark. Slide them until nothing
overlaps, before the deadline. *Tougher:* more lanes, more shared things, less room. *Relief:* the playhead sweeps through without a single spark.

### Open ports: seal
A small field of open padlocks. Draw one unbroken line through all of them; each clicks shut as you pass, and going back opens
it again. Entirely abstract: no real attack or system is depicted. *Tougher:* bigger fields with walls. *Relief:* every lock snaps shut in a wave.

### Literal bugs
Now and then a small beetle wanders across the editor. Squash it for a small bounty. Rare on purpose.
