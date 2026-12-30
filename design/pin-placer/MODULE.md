# Pin placer

Job: decide which pins the map shows, so they do not cover each other. It does not find points.

## Takes and gives

Takes the listings in list order and a way to get each one's point on screen. Gives one group of listings per pin. The map draws them.

## Rules every version follows

Every matching home is a pin or is counted in a number. Clicking a number reaches each of its homes. A pin known only to district is faded.

## Tests every version must pass

In a browser: the numbers add up to the list, and a click leads to a list that opens a home. No automated test in the repository yet.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `merge-close` | yes | every zoom change and filter | the only version |

## Decisions

### 2026-12-30 A pin known only to district is faded
Passed over: mark it another way
Why: says it is rough without more clutter
Who: Claude chose it
Look again when: readers miss the difference
