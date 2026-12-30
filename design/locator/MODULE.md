# Locator

Job: turn the address words of a post into a map point, and say how exact it is. It does not draw pins.

## Takes and gives

Takes address text and district, either may be missing. Gives latitude, longitude, the matched name, and `building`, `street`, `area`, `district` or `none`.

## When it fails

The district centre when the district is known, else no point. A listing with no point is held for review.

## Rules every version follows

A wrong point is worse than none. Never give a point without saying how exact it is.

## Tests every version must pass

`backend/test/locate.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `map-names` | yes | every address | the only version |

## Decisions

### 2026-12-30 Start with names from the map file
Passed over: an address service such as Goong or Google, which needs a key
Why: free and works offline
Who: Claude chose it
Look again when: wrong pins show up often
