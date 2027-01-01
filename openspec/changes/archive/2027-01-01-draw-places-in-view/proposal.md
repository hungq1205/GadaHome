# Proposal

## Why
The dashboard's export gave 21,551 places. With a marker for each, the page took 8 seconds to show and up to 28
seconds to zoom or drag (made-up data of that size, on a desktop processor).

## What Changes
- The map draws only the places in view, and thins a long list until it is zoomed in close.

## Capabilities

### New Capabilities

### Modified Capabilities
- `web/search`: which places are drawn.

## Impact
`web/src/search/`: a new `place-pins.js`, and the places part of `map.js`.
