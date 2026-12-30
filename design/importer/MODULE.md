# Importer

Job: load the already collected and labelled posts. It does not collect or read posts itself.

## Takes and gives

Takes the labels, the collected posts and the map names. Gives counts of new, skipped, repeated, shown and held. Run with `npm run import`.

## When it fails

That post is undone and the run stops. Running again skips what is in.

## Rules every version follows

Each post is stored as collected. Word-for-word reposts join the first listing and renew its date.

## Needs

Locator, Publish rule, Listing store.

## Tests every version must pass

`backend/test/api.test.ts` (a repeat joins, a second run adds nothing).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `labelled-file` | yes | run by hand | the only version, until the Scanner sends posts |

## Decisions

### 2026-12-30 Reposts join only when the words are identical
Passed over: join on same phone, price and district: 30 groups would merge, removing 42 listings, some perhaps different rooms
Why: a wrong merge hides a real home
Who: Claude chose it
Look again when: the Duplicate finder is built
