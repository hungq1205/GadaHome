# Listing store

## What is it?

| At a glance |  |
| --- | --- |
| Job | The only code that writes listings |
| Not its job | Reading posts, deciding what is shown |
| ID | LST |
| Used by | Pipeline, Review, Reports and removal, Expiry, Listings search (shared SQL) |
| Code | `backend/src/listing-store/` |

## How does it flow?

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

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| LST-R1 | Be the only code that writes `listings` and `overrides` | postgres | — | — | 🟡 |
| LST-R2 | Leave a value empty when the post did not say; never guess one | LST-M1 | — | — | 🟡 |
| LST-R3 | Keep a hidden price (`5x`) as written and leave the price empty | LST-M1 | LST-T1 | LST-D2 | ✅ |
| LST-R4 | Keep phone numbers apart and take them out of every text a card shows | LST-M2 | LST-T1, LST-T2 | — | ❌ |
| LST-R5 | Give a home the same number every time it is read from the same post | LST-M3 | LST-T3 | LST-D4 | ✅ |
| LST-R6 | Keep a change by hand, and apply it again when the listing is stored again | LST-M4 | REV-T2 | LST-D5 | ✅ |
| LST-R7 | Allow only the statuses `published`, `review`, `hidden`, `expired` | LST-M5 | — | — | 🟡 |
| LST-R8 | On a newer post of the same words, move the date forward and bring an expired listing back, never a hidden one | LST-M6 | EXP-T1 (expired only) | — | 🟡 |

**Not met yet**

| Rule | What happens now | How often | Smallest fix |
| --- | --- | --- | --- |
| LST-R4 | A number inside a list or a group of values in `details` is not taken out; only plain text values are | none found in the 608 collected homes | walk lists and groups too |

**Limits:** whether the stored fields match what each post says is not checked.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `postgres` | yes | always | the only version |

One level down: [postgres](postgres/DESIGN.md). It needs the Locator only for the shape of a point.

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
