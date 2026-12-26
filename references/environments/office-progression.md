# Showing a company grow

## What it does
- Game Dev Tycoon: garage with no staff, later a bigger office with seats to hire into; the move is gated on money, and capacity is the main change. [1][2]
- Software Inc: free-form building up to ten storeys plus basement. [3]
- Game Dev Studio: fill empty office space with objects; buy a new building when full; later offices gain a gaming station and gym. [4]
- Two Point Hospital: looks isometric but is not strictly so, giving a retro feel plus depth cues for size and distance (technical director). Hospitals expand into new plots. Art director describes balancing functional against pretty. [5]

## Why it works
- Empty space is a promise; filled space is a record of progress.
- Characters doing things make income visible.
- A new room is a bigger reward than a bigger number.

## What we take (our proposals; see office-stages.svg)
- One fixed-camera 2:1 isometric diorama, drawn in SVG, cutaway walls (back two only), no rotation, no zoom.
- Five stages, each with a different silhouette, palette and ambient sound:
  1. Bedroom: one desk, beige PC, pizza box, 1 seat.
  2. Garage: 2-3 seats, whiteboard, hanging lamp.
  3. Small office: 6 seats, plants, coffee machine, server closet.
  4. Studio floor: 12 seats, meeting pod, server room, lounge.
  5. Autonomous HQ: rows of agent pods, holograms, lights dimmed, humans optional.
- Fixed slots. Unbought items show as dashed ghost outlines with a price.
- Every purchase drops in with squash, dust puff and thunk (~400 ms).
- Each hired agent gets a desk, colour and idle/working/stuck poses. Screen glow colour = status.
- Monitor upgrades visibly change the player's editor too (size, theme), linking both views.
- Stage change: boxes pack, camera wipes, new room assembles, 2-3 s, skippable.
- Ambient activity scales with income: more typing, more packets along cables.
- The office is a full view one click from the editor, plus a small live thumbnail while fixing.

## What we deliberately do differently
- No building or pathfinding simulation; sprites move between fixed points.
- Office items give one clear bonus each, stated in plain words.
- Readability over realism: max ~12 animated characters on screen; beyond that show "+N" on a server rack.

## Look at
- https://store.steampowered.com/app/239820/Game_Dev_Tycoon
- https://store.steampowered.com/app/362620/Software_Inc
- https://en.wikipedia.com/wiki/Two_Point_Hospital
- https://www.pcgamesn.com/two-point-hospital/two-point-hospital-developer-interview

## Sources
1. https://store.steampowered.com/app/239820/Game_Dev_Tycoon
2. Search results: https://strategywiki.org/wiki/Game_Dev_Tycoon
3. https://store.steampowered.com/app/362620/Software_Inc
4. Search results: https://store.steampowered.com/sub/231708
5. Search results: https://www.pcgamesn.com/two-point-hospital/two-point-hospital-developer-interview , https://en.wikipedia.com/wiki/Two_Point_Hospital
