# Listings search: send-all

## Approach

Send every published card at once, at most 5,000. The browser filters.

## Inner failures

The limit counts in memory, so a restart clears it.

## Libraries, data, services and cost

Fastify, `pg`.

## Limits and makeshift parts

Works for one server only. Speed under load is not checked.

## Tests and results

Tests pass on made-up posts. The web loaded 503 real listings in a test browser.

## Decisions

### 2026-12-30 Send all cards at once, up to 5,000
Passed over: load by map square
Why: about 500 listings fit easily
Who: Claude chose it
Look again when: listings reach the thousands

### 2026-12-30 Count requests in memory
Passed over: count in the database or a cache server
Why: one server needs nothing more
Who: Claude chose it
Look again when: there is more than one server
