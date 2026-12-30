# Pin placer: merge-close

## Approach

Pins closer than 44 px on screen become one with a number.

## Steps

Walk the list in order. Join a home to a group within 44 px, else start a group. A click zooms in, or opens a list when zooming cannot separate them.

## Limits and makeshift parts

Not checked on a real phone, or for speed while dragging.

## Tests and results

Test browser: 215 homes showed as 30 pins on desktop and 9 on a phone size, numbers adding to 215.

## Decisions

### 2026-12-30 Merge pins closer than 44 px
Passed over: fixed map squares, or counts from the server
Why: follows what the eye sees
Who: Claude chose it
Look again when: counts come from the server

### 2026-12-30 Own grouping code
Passed over: a clustering library
Why: keeps the pin animations
Who: Claude chose it
Look again when: it gets slow with many pins
