# Proposal: Place addresses in the right district

**Status: not built.** These are four gaps found in the Locator on 2026-12-30.

## Why
- `Quận Cầu Giấy` is not recognised, so the home can get no point. Not seen in the collected data, but the owner can type a district freely.
- A district is a circle round its centre, so a point just over the border is accepted. How often is not measured.
- `gần Hoa Sữa` is reported as `street`, the same as being on it. None found in the collected data.
- `ngõ 9, Cầu Giấy` with no district lands on the street Phố Cầu Giấy. None found: all 4 homes placed on such a street named the road.

## What Changes
- District names are accepted in common spellings.
- District outlines replace the circles.
- A nearby name is reported as `area`.
- A bare district name is read as the district.

## Impact
`backend/locator`, and district outline data from OpenStreetMap.
