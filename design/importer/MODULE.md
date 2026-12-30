# Importer

Job: load the already collected and labelled posts. It does not collect or read posts itself.

## Takes and gives

Takes the labels, the collected posts and the map names. Gives counts of new, skipped, repeated, shown, held and blocked. Run with `npm run import`.

## When it fails

That post is undone and the run stops. Running again skips what is in.

## Rules every version follows

It only reshapes the data; each post goes through the Pipeline. Posts go in oldest first.

## Needs

Pipeline.

## Tests every version must pass

`backend/test/api.test.ts` (a repeat joins, a second run adds nothing).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `labelled-file` | yes | run by hand | the only version, until the Scanner sends posts |
