# Photos

Job: keep the pictures of a post and say which can still be shown. It does not download them.

## Takes and gives

Takes a post's photo links. Gives, for a listing, up to 8 links that still work, newest post first.

## When it fails

A link past its end is left out. The listing shows without that picture.

## Rules every version follows

Only Photos writes the media table. A picture is never shown after its link has ended.

## Needs

Which posts a listing came from, written by Pipeline.

## Tests every version must pass

`backend/test/api.test.ts` (the expired link is left out).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `links-only` | yes | always | the only version |

## Decisions

### 2026-12-30 Photos are links for now
Passed over: copying the image files
Why: simplest to start
Who: the owner chose it
Look again when: dead Facebook links hurt
