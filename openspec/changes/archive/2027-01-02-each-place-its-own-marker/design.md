# Design

## Context
All 21,551 places at once froze the map, so places were drawn only in view and thinned.

## Goals / Non-Goals
**Goals:** one marker for each place, and a map that stays quick.
**Non-Goals:** changing how home markers group.

## Decisions
- **Start at zoom 16.** On made-up data of the real size (dense worst case) a view holds about 800 places there and
  3,300 at zoom 15, which covered the map and took 3 seconds on a slowed processor. Passed over: zoom 15; thinning,
  which hides places; drawing on a canvas from further out, which would redo the pins.

## Risks / Trade-offs
- Places need more zooming to see -> the zoom is one number in `place-pins.js`.
