# Publish rule

Job: decide whether a new listing is shown or held for review. It does not check for scams yet.

## Takes and gives

Takes whether it has a point, its phone numbers, the poster link and the post link. Gives `published` or `review`.

## Rules every version follows

Shown only with a point and at least one way to reach someone. In doubt, review.

## Tests every version must pass

`backend/test/locate.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `pin-and-contact` | yes | every new listing | the only version |

## Decisions

### 2026-12-30 Show a listing pinned only at its district centre
Passed over: hold it for review
Why: the pin is faded to say it is rough
Who: Claude chose it
Look again when: readers are misled

### 2026-12-30 Show a listing with no price
Passed over: hold it
Why: many real posts give no price
Who: Claude chose it
Look again when: they turn out to be low quality

### 2026-12-30 Hold a listing with no point
Passed over: show it in the list only
Why: the site is a map
Who: Claude chose it
Look again when: too many good ones are held
