# Listings search

Job: answer the web app with listings. It does not change anything.

## Takes and gives

Takes kinds, price range, bedrooms and map box, or a listing number. Other modules add their own addresses to the same server. Gives `/search` points, `/cards` cards, `/listings/:id` one listing with contact and post text, and `/health`.

## When it fails

Bad input gets 400, an unknown or hidden listing 404, too many requests 429 with the wait. The web keeps what it shows and offers retry.

## Rules every version follows

Only published listings. No phone number, post text or poster link outside one listing's details. Details are limited per visitor to 40 a minute and 300 a day, the rest to 120 and 5,000. Photo links come from Photos.

## Needs

The listings written by Listing store, and Photos.

## Tests every version must pass

`backend/test/api.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `send-all` | yes | every request | the only version |

## Decisions

### 2026-12-30 Details include the original post text
Passed over: contact only
Why: the reader can check the facts
Who: Claude chose it
Look again when: before going online

### 2026-12-30 A request limit, with details held tighter
Passed over: no limit
Why: slows anyone collecting phone numbers in bulk
Who: Claude chose it
Look again when: real visitors hit it
