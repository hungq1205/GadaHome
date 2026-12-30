# Listing store

Job: the only code that writes listings. It does not read posts or decide what is shown.

## Takes and gives

Takes one home read from a post, its map point, a status and the post date. Takes changes by hand and a number of days after which to expire. Gives the final record of each listing, with a number made from source, post id and the home's position in the post.

## When it fails

The write is refused and the caller undoes the whole post.

## Rules every version follows

An empty value means "the post did not say". A hidden price like "5x" is kept as written and the price stays empty. Phone numbers are stored apart and removed from the address text. A rebuild gives every listing the same number. A change by hand is kept apart and put back when the listing is stored again. Statuses are published, review, hidden and expired.

## Needs

Locator, for the shape of a map point.

## Tests every version must pass

`backend/test/api.test.ts` (same number after a rebuild) and `locate.test.ts` (hidden price, phones) and `owner.test.ts` (changes and expiry).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `postgres` | yes | always | the only version |

## Decisions

### 2026-12-30 Shared beds are stored, not shown on the web
Passed over: show them as rooms
Why: they are not rooms
Who: Claude chose it
Look again when: the site gets a shared-bed filter

### 2026-12-30 A hidden price is kept as written and the price left empty
Passed over: guess the number
Why: a guess would look like a fact
Who: Claude chose it
Look again when: posters accept a rounded guess

### 2026-12-30 The poster name is kept with the post
Passed over: drop it
Why: needed to reach the poster when there is no phone
Who: Claude chose it
Look again when: a removal request asks for it

### 2026-12-30 A listing number is made from its source post
Passed over: numbers 1, 2, 3
Why: rebuilding the database keeps every link
Who: Claude chose it
Look again when: never, once links are shared

### 2026-12-30 Changes by hand are stored apart from the listing
Passed over: overwrite the listing only
Why: reading the posts again must not undo the owner's corrections
Who: Claude chose it
Look again when: the owner wants a history of changes
