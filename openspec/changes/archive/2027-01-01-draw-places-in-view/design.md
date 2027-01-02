# Design

## Context
`map.js` made a marker for every place at the start. Leaflet slows with tens of thousands.

## Goals / Non-Goals
**Goals:** the search page stays quick with the places of a whole city.
**Non-Goals:** fewer home markers; loading places by area.

## Decisions
- **Make and drop markers as the view moves.** Passed over: drawing on a canvas, which would redo the pins' look and
  hover; a clustering library, which adds a dependency and count bubbles that look like home groups.
- **One place for each square** when there are many. Passed over: every place in view, thousands at middle zooms.

## Risks / Trade-offs
- A place can be missing until zoomed in -> all show from zoom 17.
