# Listings search

## What is it?

| At a glance |  |
| --- | --- |
| Job | Answers the web app with listings |
| Not its job | Changing anything |
| ID | SRCH |
| Used by | the web app |
| Code | `backend/src/listings-search/` |
| Server | other modules add their own addresses to the same server |

## How does it flow?

```mermaid
flowchart LR
  q[/request/] --> lim{within the limit?} --> ok{well formed?} --> db[read published listings] --> a[/answer/]
  lim -. no .-> e429[/429 with the wait/]:::fail
  ok -. no .-> e400[/400/]:::fail
  db -. no such listing .-> e404[/404/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Request | Takes (all may be left out) | Gives |
| --- | --- | --- |
| `GET /search` | `kinds` (`house`, `room`, `shared_bed`, commas), `priceMin`, `priceMax` (dong, whole), `bedrooms` (0 to 50), `bbox` (west,south,east,north) | `{ listings: [{ id, kind, price_from, lat, lon }] }` |
| `GET /cards` | `ids` (up to 500, commas) | `{ cards: [card] }` |
| `GET /listings/:id` | the number | a card plus `text` (the post) and `contact: { phones, posterUrl, postUrl }` |
| `GET /health` | nothing | `{ ok: true }` |

A **card** has `id` (text), `kind`, the fields of a home except phones (each `null` when unknown), `details`, `place_match`, `posted_at`, `lat`, `lon`, `photos` (links).

Answers are ordered newest post first. Unknown parameters are ignored; a value of the wrong form gets 400. `bedrooms` is an exact match, and 0 finds nothing, since no home is stored with 0. A price filter leaves out listings with no price. `priceMin` compares with the upper price, `priceMax` with the lower.

**Example** (made-up):

| Request | Answer |
| --- | --- |
| `/search?kinds=room&priceMax=4000000` | `{"listings":[{"id":"…","kind":"room","price_from":3000000,"lat":21.04,"lon":105.775}]}` |
| `/listings/999999` | 404 `{"error":"not_found"}` |
| `/search?bbox=a` | 400 |

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SRCH-R1 | Give only published listings | SRCH-M1 | SRCH-T4 | — | ✅ |
| SRCH-R2 | Never give a phone number, post text or poster link outside one listing's details | SRCH-M1 | SRCH-T1 | — | ✅ |
| SRCH-R3 | Give the contact and the post text with one listing | send-all | SRCH-T2 | SRCH-D1 | ✅ |
| SRCH-R4 | Answer bad input with 400 and an unknown or hidden listing with 404 | SRCH-M2 | SRCH-T2, SRCH-T4 | — | ✅ |
| SRCH-R5 | Limit details to 40 a minute and 300 a day per visitor, however the address is written | SRCH-M3 | SRCH-T3, SRCH-T5, SHR-T1 | SRCH-D2 | ✅ |
| SRCH-R6 | Limit all else to 120 a minute and 5,000 a day per visitor | SRCH-M3 | — | SRCH-D2 | 🟡 |
| SRCH-R7 | Leave out photo links that have expired | Photos | SRCH-T1 | — | ✅ |
| SRCH-R8 | Let a browser read answers only from the addresses the owner listed | SRCH-M4 | SRCH-T6 | — | ✅ |
| SRCH-R9 | Never change stored data | send-all | — | — | 🟡 |

**Limits**

| What | Agreed limit | Measured |
| --- | --- | --- |
| Answer time | none agreed | not measured |
| Visitors at once | none agreed | not measured |
| Listings in one answer | at most 5,000 | 503 loaded in a test browser |

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `send-all` | yes | every request | the only version |

One level down: [send-all](send-all/DESIGN.md). It needs the listings written by Listing store, and Photos.

## Why this way?

### SRCH-D1 Details include the original post text

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The fields are read from free text and may be wrong. |
| Chosen | Include the text: the reader can check the facts |
| Evidence | none recorded |
| Cost to us | the text can hold names and numbers |
| Who | Claude |
| Look again when | before going online |

| Option | For | Against |
| --- | --- | --- |
| Include the text | the reader can check the facts | the text can hold names and numbers |
| Contact only | not recorded | not recorded |

### SRCH-D2 A request limit, with details held tighter

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Details carry phone numbers. |
| Chosen | Limit requests: slows anyone collecting phone numbers in bulk |
| Evidence | none recorded |
| Cost to us | a heavy real visitor is stopped too |
| Who | Claude |
| Look again when | real visitors hit it |

| Option | For | Against |
| --- | --- | --- |
| Limit requests | slows anyone collecting phone numbers in bulk | a heavy real visitor is stopped too |
| No limit | not recorded | not recorded |
