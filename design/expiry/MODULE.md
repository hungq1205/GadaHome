# Expiry

Job: decide when a listing is too old to show. Listing store makes the change.

## Takes and gives

Takes nothing but the date. Gives how many listings it took off the map.

## When it fails

The listings stay as they were; the Runner tries again.

## Rules every version follows

A listing whose newest post is older than 30 days is not shown. The same words posted again bring it back. A listing the owner removed does not come back.

## Needs

Listing store. Run by the Runner once a day.

## Tests every version must pass

`backend/test/owner.test.ts` (expires, then comes back).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `daily-sweep` | yes | once a day | the only version |

## Decisions

### 2026-12-30 30 days, counted from the newest post date
Passed over: count from the day it was collected; 14 or 60 days
Why: a post's age is what a renter would judge
Who: the owner agreed to 30 days; Claude chose what it counts from
Look again when: good homes vanish, or rented ones linger
