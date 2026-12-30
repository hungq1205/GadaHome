# Pipeline: in-order

## Approach

Plain function calls inside one database transaction for each post.

## Limits and makeshift parts

Intake checks and the Duplicate finder are not built, so their steps are missing except joining identical words. The extractor is not called: its output arrives with the post.

## Tests and results

Tests pass on made-up posts. Joining has not run on real reposts, because the collected data has none.
