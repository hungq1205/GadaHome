# Proposal: Add the Locator

Written on 2026-12-31 from the earlier design files, to keep the reasons. The work was done on 2026-12-30.

## Why
Posts give addresses in words, often only an alley and a street, and the site is a map.

## What Changes
- A new `backend/locator` capability that turns an address and a district into a point and a match level.

## Impact
Used by Intake for every new listing and by Moderation for a corrected address.
