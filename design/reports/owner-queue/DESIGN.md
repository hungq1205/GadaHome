# Reports and removal: owner-queue

## Approach

A table of reports and a table of blocked numbers. The web has a button for each reason on a listing.

## Limits and makeshift parts

5 reports a minute and 20 a day per visitor, at most 20 open for each reason on a listing. Removal hides a listing; the collected post, with its number, stays in the database. Erasing it for good is not built. A blocked poster with no number in the post is not caught.

## Decisions

### 2026-12-30 Numbers are compared with spaces and +84 removed
Passed over: compare as written
Why: the same number is written many ways
Who: Claude chose it
Look again when: never
