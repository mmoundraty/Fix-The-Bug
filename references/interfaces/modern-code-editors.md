# Modern code editors (VS Code as the model)

The costume of our game. Borrow the silhouette, not the density.

## What it does
- Six areas: editor, primary side bar, secondary side bar (chat by default), activity bar (far left icons), bottom panel (output, errors, terminal), status bar. [1]
- Tabs above the editor; breadcrumbs under them show the file path; a minimap on the right gives an overview of the file. [1]
- The layout is designed to maximise editor space while keeping the project browsable. [1]

## Why it works
- Instantly reads as "a code editor", even to non-programmers (from general knowledge, not verified).
- Stable regions: the eye learns where things live.
- The minimap is a whole-file overview for free.

## What we take (our proposals; see editor-layout.svg)
- Editor = the playfield, at least 60% of width and 75% of height on desktop.
- File tree = job sheet: each file shows dirt %, turns clean/green when done.
- Minimap = dirt radar: red specks where corruption remains; click to jump.
- Bottom panel = test runner. Tests are big lights that turn green one by one.
- Status bar = money, XP bar, reputation, combo. Money top-right or status bar, never both.
- Activity bar = game menus: Projects, Shop, Agents, Office.
- Secondary side bar = agent team chat, closed until the first hire.
- Tabs = bugs or files in the current contract.
- Code at 18-20 px, line height 1.6, so tokens are draggable targets (at least 44 px hit area).
- Fake but readable code with plain words ("if cart is empty"), so no coding knowledge is needed.
- Stage the reveal: minute 0 shows only the editor.

## What we deliberately do differently
- Not Monaco: we need per-token sprites, physics, particles and drag. Render tokens ourselves (DOM/SVG) with a canvas overlay for dirt and particles.
- No menus, no settings walls, no 12 px text, no grey-on-grey.
- Saturated colour and thick shapes; panels feel like game HUD, not SaaS cards.
- On phones: editor full screen, everything else in a bottom dock.

## Tutorial note
- Poki advises teaching with images, animation and gestures, and introducing controls gradually. [2] Use a ghost hand showing the drag, not a coach-mark tour.

## Look at
- https://code.visualstudio.com/docs/editing/getting-started/userinterface (annotated screenshots)

## Sources
1. https://code.visualstudio.com/docs/editing/getting-started/userinterface
2. https://developers.poki.com/guide/easy-access
