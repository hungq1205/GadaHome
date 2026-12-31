# Listings

## What is it?

| At a glance |  |
| --- | --- |
| Job | Keeps every home, shows the public ones, and takes old ones off the map |
| Not its job | Reading posts, locating addresses, deciding what the owner or a visitor’s report does |
| ID | LST (store), SRCH (search), PHO (photos), EXP (expiry), PUB (publish rule) |
| Used by | the web app, Intake, Moderation, the start-up file |
| Code | `backend/src/modules/listings/` |

## How does it flow?

```mermaid
flowchart LR
  h[/a home from Intake/] --> rule[Publish rule] --> st[(Store and Photos)] --> se[Search] --> web[/cards and details/]
  owner[/change from Moderation/] --> st
  day[/once a day/] --> ex[Expiry] --> st
  se -. unknown, bad or too many .-> f[/404, 400 or 429/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

### Listing store

```mermaid
flowchart LR
  u[/one home read from a post/] --> s[split into columns, phones, the rest] --> l[/listing/]
  c[/change by hand/] --> a[apply and remember it] --> l
  d[/days to keep/] --> e[expire old ones] --> l
  s -. write refused .-> f[/caller undoes the whole post/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in**

| Call | Takes | Gives |
| --- | --- | --- |
| `addListing(db, id, unit, spot, status, postedAt)` | one home (`unit`), its Locator point, `published` `review` or `hidden`, the post date or `null` | nothing |
| `listingId(source, sourcePostId, unit)` | where the home came from; `unit` is its position in the post, from 0 | the number, as text |
| `changeListing(db, id, change)` | `status`, `address`, `district`, `price_from`, `price_to`, `area_m2`, `lat` with `lon`, `place_match`; each may be left out | `false` when there is no such listing |
| `seenAgain(db, id, postedAt)` | a newer post of the same words | nothing |
| `expireOlderThan(db, days)` | a number of days | how many were taken off the map |

**A home** (`unit`) has `type` (`house`, `room`, `shared_bed`), `phones` (list of text, may be missing) and any of these, each may be missing: `address`, `district`, `price_from`, `price_to` (dong a month, above 0), `negotiable`, `area_m2`, `bedrooms`, `bathrooms`, `floors`, `on_floor`, `furnishing` (`full`, `basic`, `empty`), `private_bathroom`, `washer` (`private`, `shared`), `elevator`, `balcony_or_yard`, `car_access` (`inside`, `door`, `near`, `none`), `motorbike_parking`, `landlord_free`, `pets`, `layout`, `building`. Any other field is kept in `details`.

**Example** (made-up):

| Goes in | Stored |
| --- | --- |
| `price_from: "5x"`, `address: "ngõ 1 Láng 0900 000 000"`, `deposit_months: 1` | price empty, `details.price_from_text` = `5x`, address `ngõ 1 Láng`, `details.deposit_months` = 1 |
| `listingId("test", "1", 0)` | the same number on every run |

### Listings search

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

The browser does the filtering.

### Photos

```mermaid
flowchart LR
  p[/photo links of a post/] --> k[keep each with its end date] --> s[pick the ones still live] --> o[/up to 8 links for a listing/]
  s -. past its end .-> x[/left out/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `addPhotos(db, rawPostId, photos)`, each `{ page, image }`; either may be missing. **Comes out:** `LIVE_LINKS`, the SQL that lists a listing's live links.

**Example** (made-up):

| Link | Ends |
| --- | --- |
| `https://example.com/a.jpg?oe=10000000` | 1978-07-04T21:24:16.000Z, so it is left out |
| `https://example.com/a.jpg` | never |

### Expiry

```mermaid
flowchart LR
  d[/today/] --> a{newest post older than 30 days?} -- yes --> x[/off the map/]
  a -- no --> k[/stays/]
  x --> r[same words posted again] --> k
  a -. database away .-> f[/nothing changes, tried again/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `sweep(db, days)`, `days` is 30 when left out. **Comes out:** how many listings it took off.

**Example** (made-up): a listing whose newest post is 40 days old is taken off; `sweep` gives 1.

### Publish rule

```mermaid
flowchart LR
  i[/point yes or no, phones, poster link, post link/] --> r{point and a way to reach someone?}
  r -- yes --> p[/published/]
  r -. no .-> v[/review/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `publishStatus({ pinned, phones, posterUrl, postUrl })`

| Field | Type | May be missing |
| --- | --- | --- |
| `pinned` | true or false | no |
| `phones` | list of text | may be empty |
| `posterUrl` | text or `null` | yes |
| `postUrl` | text or `null` | yes |

**Comes out:** `published` or `review`.

**Examples** (made-up):

| `pinned` | `phones` | `posterUrl` | `postUrl` | Gives |
| --- | --- | --- | --- | --- |
| true | `[]` | `null` | `null` | `review` |
| false | `["0900000000"]` | `null` | `null` | `review` |
| true | `[]` | a link | `null` | `published` |
| true | `["0900000000"]` | `null` | `null` | `published` |

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

### Listing store

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| LST-R1 | Be the only code that writes `listings` and `overrides` | `store.ts` | SYS-T7 | — | ✅ |
| LST-R2 | Leave a value empty when the post did not say; never guess one | LST-M1 | LST-T5 | — | ✅ |
| LST-R3 | Keep a hidden price (`5x`) as written and leave the price empty | LST-M1 | LST-T1 | LST-D2 | ✅ |
| LST-R4 | Keep phone numbers apart and take them out of every text a card shows | LST-M2 | LST-T1, LST-T2, REV-T3 | — | ✅ |
| LST-R5 | Give a home the same number every time it is read from the same post | LST-M3 | LST-T3 | LST-D4 | ✅ |
| LST-R6 | Keep a change by hand, and apply it again when the listing is stored again | LST-M4 | REV-T2 | LST-D5 | ✅ |
| LST-R7 | Allow only the statuses `published`, `review`, `hidden`, `expired` | LST-M5 | LST-T5 | — | ✅ |
| LST-R8 | On a newer post of the same words, move the date forward and bring an expired listing back, never a hidden one | LST-M6 | EXP-T1, LST-T4 | — | ✅ |
| LST-M1 | Put a field in its column only when it is known and, for numbers, above 0; else keep the words in `details` | `store.ts` | LST-T1 | LST-D6 | ✅ |
| LST-M2 | Remove anything shaped like a Vietnamese phone number from text at any depth, and from addresses typed by hand | `store.ts` | LST-T2 | — | ✅ |
| LST-M3 | Number = first 13 hex digits of SHA-256 of source, post id and position | `store.ts` | LST-T3 | — | ✅ |
| LST-M4 | Keep changes in `overrides`, newest value wins, and apply them after an insert | `store.ts` | REV-T2 | — | ✅ |
| LST-M5 | Let the table itself refuse other statuses and kinds | `001_init.sql` | LST-T5 | — | ✅ |
| LST-M6 | Change `expired` to `published` on a repost, leave other statuses | `store.ts` | EXP-T1 | — | ✅ |

**Limits:** a number spelled in words, or split by letters, is not recognised. Whether the stored fields match what each post says is not checked.

**Limits:** 13 hex digits keep a number exact in a browser; two homes getting the same one is possible in theory and would be refused.

### Listings search

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SRCH-R1 | Give only published listings | SRCH-M1 | SRCH-T4 | — | ✅ |
| SRCH-R2 | Never give a phone number, post text or poster link outside one listing's details | SRCH-M1 | SRCH-T1 | — | ✅ |
| SRCH-R3 | Give the contact and the post text with one listing | `search.ts` | SRCH-T2 | SRCH-D1 | ✅ |
| SRCH-R4 | Answer bad input with 400 and an unknown or hidden listing with 404 | SRCH-M2 | SRCH-T2, SRCH-T4 | — | ✅ |
| SRCH-R5 | Limit details to 40 a minute and 300 a day per visitor, however the address is written | SRCH-M3 | SRCH-T3, SRCH-T5, SHR-T1 | SRCH-D2 | ✅ |
| SRCH-R6 | Limit all else to 120 a minute and 5,000 a day per visitor | SRCH-M3 | — | SRCH-D2 | 🟡 |
| SRCH-R7 | Leave out photo links that have expired | Photos | SRCH-T1 | — | ✅ |
| SRCH-R8 | Let a browser read answers only from the addresses the owner listed | SRCH-M4 | SRCH-T6 | — | ✅ |
| SRCH-R9 | Never change stored data | `search.ts` | — | — | 🟡 |
| SRCH-M1 | Select only published listings, and name the card fields one by one | `search.ts` | SRCH-T1, SRCH-T4 | — | ✅ |
| SRCH-M2 | Check every parameter against a fixed pattern before the query | `search.ts` | SRCH-T2 | — | ✅ |
| SRCH-M3 | Count per visitor address in memory, and pick the details limit by which address answers | `search.ts`, `shared/limit.ts` | SRCH-T5 | SRCH-D4 | ✅ |
| SRCH-M4 | Send `access-control-allow-origin` only to origins in `WEB_ORIGINS`, and answer the browser check for a report | `search.ts` | SRCH-T6 | — | ✅ |

**Limits**

| What | Agreed limit | Measured |
| --- | --- | --- |
| Answer time | none agreed | not measured |
| Visitors at once | none agreed | not measured |
| Listings in one answer | at most 5,000 | 503 loaded in a test browser |

**Limits:** works for one server only; a restart clears the counts. Behind a proxy without `TRUST_PROXY`, all visitors share one count.

### Photos

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PHO-R1 | Be the only code that writes `media` | `photos.ts` | SYS-T7 | — | ✅ |
| PHO-R2 | Never give a link after its end | PHO-M2 | SRCH-T1 | — | ✅ |
| PHO-R3 | Give at most 8 links for a listing, the newest post by date first | PHO-M2 | — | — | 🟡 |
| PHO-R4 | Skip a photo that has no image link | PHO-M1 | — | — | 🟡 |
| PHO-R5 | Download nothing | `photos.ts` | — | PHO-D1 | 🟡 |
| PHO-M1 | Read Facebook's `oe` as hexadecimal seconds since 1970 | `photos.ts` | SRCH-T1 | — | ✅ |
| PHO-M2 | Filter by end date at the moment of the query | `photos.ts` | SRCH-T1 | — | ✅ |

**Limits:** a link removed before its end still looks alive. The photo's page link is stored but not shown.

### Expiry

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| EXP-R1 | Within a day, take off the map a listing whose newest post is older than 30 days | EXP-M1 | EXP-T1 (the sweep, not the daily run) | EXP-D1 | 🟡 |
| EXP-R2 | Bring it back when the same words are posted again | Listing store | EXP-T1 | — | ✅ |
| EXP-R3 | Never bring back a listing the owner removed | Listing store | LST-T4 | — | ✅ |
| EXP-R4 | Count a post with no date from when it was stored | EXP-M1 | EXP-T1 | — | ✅ |
| EXP-M1 | Expire published listings where the post date, or else the stored date, is older than the days given | `expiry.ts` | EXP-T1 | — | ✅ |

**Limits:** it cannot tell that a home was rented sooner, or that a post was deleted. The collected posts are mostly from 22 to 24 December, so by about 23 January nearly all would be hidden unless new posts come in.

### Publish rule

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PUB-R1 | Show a listing only when it has a point | PUB-M1 | PUB-T1 | PUB-D3 | ✅ |
| PUB-R2 | Show it only with a way to reach someone: a phone number, the poster link or the post link | PUB-M1 | PUB-T1 | — | ✅ |
| PUB-R3 | In every other case hold it for review | PUB-M1 | PUB-T1 | — | ✅ |
| PUB-R4 | Do not hold a listing for a missing price or a district-only pin | PUB-M1 | — | PUB-D1, PUB-D2 | 🟡 |
| PUB-M1 | `published` when `pinned` and any of `phones`, `posterUrl`, `postUrl`; else `review` | `publish-rule.ts` | PUB-T1 | — | ✅ |

**Limits:** a phone number is not checked to be real or dialable. The rule is makeshift: scam, spam and age rules come with Intake checks.

**Measured** on 608 collected homes: 521 shown, 87 held (31 no contact, 50 no point, 6 both).

## What is it made of?

| File | What it holds | ID |
| --- | --- | --- |
| `store.ts` | the only writing of listings and of changes by hand | LST |
| `search.ts` | the server (Moderation adds its own addresses to it), the public requests, the limits | SRCH |
| `photos.ts` | photo links, their end dates, the live ones | PHO |
| `expiry.ts` | the 30 days and the sweep | EXP |
| `publish-rule.ts` | shown or held | PUB |

| Table | What it holds | Written by |
| --- | --- | --- |
| `listings` | a column for each fact people filter on, `phones`, `details`, the point, the status | `store.ts` |
| `overrides` | changes by hand, no link to `listings` so it outlives a row | `store.ts` |
| `media` | link, page link, end date, order | `photos.ts` |

It needs the Locator only for the shape of a point. It also reads `raw_posts` and `listing_sources`, which Intake writes: `newestPost` (used by search and by Moderation) gives the post text and contact, and `LIVE_LINKS` finds the photos of the posts a listing came from. Search needs Fastify. The database is PostgreSQL 16 with PostGIS; the tables are in `backend/migrations/`.

## Why this way?

### LST-D1 Shared beds are stored, not shown on the web

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts offer houses, rooms and shared beds; the site has no shared-bed filter. |
| Chosen | Store, do not show: they are not rooms |
| Evidence | none recorded |
| Cost to us | they cannot be found on the site |
| Who | Claude |
| Look again when | the site gets a shared-bed filter |

| Option | For | Against |
| --- | --- | --- |
| Store, do not show | they are not rooms | they cannot be found on the site |
| Show them as rooms | not recorded | not recorded |

### LST-D2 A hidden price is kept as written and the price left empty

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some posts write the price as `5x`. |
| Chosen | Keep the words: a guess would look like a fact |
| Evidence | none recorded |
| Cost to us | such homes drop out of price filters |
| Who | Claude |
| Look again when | posters accept a rounded guess |

| Option | For | Against |
| --- | --- | --- |
| Keep the words | a guess would look like a fact | such homes drop out of price filters |
| Guess the number | not recorded | not recorded |

### LST-D3 The poster name is kept with the post

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some posts give no phone number. |
| Chosen | Keep it: needed to reach the poster when there is no phone |
| Evidence | none recorded |
| Cost to us | personal data is stored |
| Who | Claude |
| Look again when | a removal request asks for it |

| Option | For | Against |
| --- | --- | --- |
| Keep it | needed to reach the poster when there is no phone | personal data is stored |
| Drop it | not recorded | not recorded |

### LST-D4 A listing number is made from its source post

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The database can be rebuilt from the collected posts. |
| Chosen | Number from source, post id and position: rebuilding the database keeps every link |
| Evidence | none recorded |
| Cost to us | numbers are long, and reading units in another order would renumber them |
| Who | Claude |
| Look again when | never, once links are shared |

| Option | For | Against |
| --- | --- | --- |
| Number from source, post id and position | rebuilding the database keeps every link | numbers are long, and reading units in another order would renumber them |
| Numbers 1, 2, 3 | not recorded | not recorded |

### LST-D5 Changes by hand are stored apart from the listing

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner corrects listings, and posts can be read again. |
| Chosen | A table of its own: reading the posts again must not undo the corrections |
| Evidence | none recorded |
| Cost to us | a history of changes is not kept, only the latest values |
| Who | Claude |
| Look again when | the owner wants a history of changes |

| Option | For | Against |
| --- | --- | --- |
| A table of its own | reading the posts again must not undo the corrections | a history of changes is not kept, only the latest values |
| Overwrite the listing only | not recorded | not recorded |

### LST-D6 Columns for facts you can filter on, the rest in one flexible field

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts mention many kinds of fact, a few of which people filter on. |
| Chosen | Columns plus `details`: fast filters without a schema change for each new fact |
| Evidence | none recorded |
| Cost to us | facts in `details` cannot be filtered quickly |
| Who | Claude |
| Look again when | a flexible fact needs filtering |

| Option | For | Against |
| --- | --- | --- |
| Columns plus `details` | fast filters without a schema change for each new fact | facts in `details` cannot be filtered quickly |
| A column for everything, or everything flexible | not recorded | not recorded |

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

### SRCH-D3 Send all cards at once, up to 5,000

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The web app filters what it has loaded. |
| Chosen | All at once: about 500 listings fit easily |
| Evidence | 503 loaded in a test browser |
| Cost to us | first load grows with the listings |
| Who | Claude |
| Look again when | listings reach the thousands |

| Option | For | Against |
| --- | --- | --- |
| All at once | about 500 listings fit easily | first load grows with the listings |
| Load by map square | not recorded | not recorded |

### SRCH-D4 Count requests in memory

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | One server runs. |
| Chosen | In memory: one server needs nothing more |
| Evidence | none recorded |
| Cost to us | counts are lost on restart |
| Who | Claude |
| Look again when | there is more than one server |

| Option | For | Against |
| --- | --- | --- |
| In memory | one server needs nothing more | counts are lost on restart |
| Count in the database or a cache server | not recorded | not recorded |

### PHO-D1 Photos are links for now

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts carry Facebook picture links. |
| Chosen | Keep links: simplest to start |
| Evidence | none recorded |
| Cost to us | links die after some weeks |
| Who | the owner |
| Look again when | dead Facebook links hurt |

| Option | For | Against |
| --- | --- | --- |
| Keep links | simplest to start | links die after some weeks |
| Copy the image files | not recorded | not recorded |

### EXP-D1 30 days, counted from the newest post date

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Old posts stay up after the home is taken. |
| Chosen | 30 days from the post date: a post's age is what a renter would judge |
| Evidence | none recorded |
| Cost to us | a home still free is hidden unless posted again |
| Who | the owner agreed to 30 days; Claude chose what it counts from |
| Look again when | good homes vanish, or rented ones linger |

| Option | For | Against |
| --- | --- | --- |
| 30 days from the post date | a post's age is what a renter would judge | a home still free is hidden unless posted again |
| From the day it was collected; 14 or 60 days | not recorded | not recorded |

### PUB-D1 Show a listing pinned only at its district centre

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some posts name only the district. |
| Chosen | Show it, with a faded pin: the pin is faded to say it is rough |
| Evidence | none recorded |
| Cost to us | the pin may be far from the home |
| Who | Claude |
| Look again when | readers are misled |

| Option | For | Against |
| --- | --- | --- |
| Show it, with a faded pin | the pin is faded to say it is rough | the pin may be far from the home |
| Hold it for review | not recorded | not recorded |

### PUB-D2 Show a listing with no price

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many real posts give no price. |
| Chosen | Show it: many real posts give no price |
| Evidence | none recorded |
| Cost to us | it drops out when a price filter is used |
| Who | Claude |
| Look again when | they turn out to be low quality |

| Option | For | Against |
| --- | --- | --- |
| Show it | many real posts give no price | it drops out when a price filter is used |
| Hold it | not recorded | not recorded |

### PUB-D3 Hold a listing with no point

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some addresses cannot be placed. |
| Chosen | Hold it: the site is a map |
| Evidence | none recorded |
| Cost to us | the owner has more to review |
| Who | Claude |
| Look again when | too many good ones are held |

| Option | For | Against |
| --- | --- | --- |
| Hold it | the site is a map | the owner has more to review |
| Show it in the list only | not recorded | not recorded |
