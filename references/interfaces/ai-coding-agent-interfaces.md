# AI coding agent interfaces

Source material for how our simulated agents should look and report. All our agents are simulated; no real model calls.

## What it does
- Plan mode: the agent proposes an approach and edits only after approval. [1][2]
- Claude Code offers a ladder of autonomy modes: ask for approval (default), auto-accept edits, plan, auto (a classifier reviews actions and blocks risky ones), and fewer checks still. [1]
- On plan approval you choose: continue in auto, review each edit, or keep planning. [1]
- Cursor: edits appear in a diff view as they are made and can be rejected; "Restore Checkpoint" rolls files back; a Stop button and queued follow-ups. [2]
- Users complained when an update moved from per-change accept/reject to session-level review (forum posts). [3]
- GitHub added an Agents tab with easier-to-read session logs. [4]

## Why it works
- A plan shows intent before action; a diff shows exactly what changed; a checkpoint makes mistakes cheap.
- Autonomy levels let trust grow gradually.

## What we take (our proposals)
- Autonomy is the progression track for each agent:
  1. Suggests: highlights the fix, you drag it.
  2. Asks: shows the change, you approve with one big button (or swipe).
  3. Auto with review: batch approval every N fixes.
  4. Fully autonomous.
- Each agent has: avatar, one-word status (Thinking / Fixing / Testing / Stuck / Idle), a progress ring on the bug it owns, and its own colour.
- The agent's cursor is visible in the editor and performs the same minigame verb the player uses, faster as it levels. This is real progress, not a fake spinner.
- Diffs as animation: red fragment crumbles, green one slides in.
- "Stuck" raises a hand with a bubble; rescuing it pays a bonus.
- Occasional agent mistake at low level; "rewind" button as a satisfying reverse animation.
- Feed messages are short and characterful, max one line, never scrolling walls.
- Progress bars must reflect real simulation state (project rule: no fake indicators).

## What we deliberately do differently
- No chat prompting, tokens, permissions dialogs or raw logs.
- Approval is juicy, not dutiful: stamp, sound, coins.
- Agents have personalities and desks in the office view.
- Fictional names and visuals; do not imitate a real product's branding.

## Look at
- https://code.claude.com/docs/en/permission-modes
- https://docs.grok.com/build/agents-window/help/ai-features/agent (where cursor.com/help redirected on 2026-12-25)
- https://github.blog/changelog/2026-01-26-introducing-the-agents-tab-in-your-repository

## Sources
1. https://code.claude.com/docs/en/permission-modes
2. https://docs.grok.com/build/agents-window/help/ai-features/agent
3. Search results: https://forum.cursor.com/t/bring-back-per-change-apply-inline-diff-review-you-re-throwing-away-your-best-ux-advantage/160856
4. Search result: https://github.blog/changelog/2026-01-26-introducing-the-agents-tab-in-your-repository
