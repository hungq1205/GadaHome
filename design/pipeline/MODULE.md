# Pipeline

Job: hold the order of the steps for one post. Locating, the publish rule, photos, blocking and writing listings are their own modules. The Pipeline itself keeps the post and what was read, and joins word-for-word repeats.

## Takes and gives

Takes one post with what was read from it. Gives whether it was already in or a repeat, and how many homes are shown, held or blocked.

## When it fails

Nothing of that post is kept, and the error goes to the caller.

## Rules every version follows

The order is: keep the post, record what was read, keep photo links, join a word-for-word repeat, else locate each home, decide whether it shows, and store it. A post already in does nothing.

## Needs

Locator, Publish rule, Listing store, Photos, Reports and removal.

## Tests every version must pass

`backend/test/api.test.ts` and `owner.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `in-order` | yes | every new post | the only version |

## Decisions

### 2026-12-30 The order of the steps is a module of its own
Passed over: leave it inside the Importer
Why: the Scanner and posting by users will need the same order
Who: Claude chose it
Look again when: never

### 2026-12-30 All of one post is stored at once
Passed over: a job for each step
Why: every step is quick today
Who: Claude chose it
Look again when: the Extractor is connected, which is slow and can fail on its own

### 2026-12-30 Reposts join only when the words are identical
Passed over: join on same phone, price and district: 30 groups would merge, removing 42 listings, some perhaps different rooms
Why: a wrong merge hides a real home
Who: Claude chose it
Look again when: the Duplicate finder is built
