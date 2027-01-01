# Search page and front page: notes

What it must do is in [the spec](../../openspec/specs/web/search/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  l[/samples, or cards from Listings search/] --> f[front page and search page] --> d[/list, map, listing page/]
  d -- open a listing --> c[/contact and post text/]
  l -. cannot load .-> e[/says so, offers retry/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** cards from [Listings search](../backend/listings.md) when `VITE_API_URL` is set (`--mode real`), else the samples. What the visitor types, taps and drags. **Comes out:** what the visitor sees; a report to [Reports and removal](../backend/moderation.md).

Addresses: `#/` the front page, `#/search`, `#/search/room` or `/house`, and `#/search/room/<id>` for one listing's page. The first view shows houses up to 25 million only, so rooms appear after choosing them.

**Example** (made-up): with a price slider at its top end, a home at 60 triệu still shows.

## Known gaps and limits

**Limits:** no agreed speed limit, not measured on a real phone. Only the escaping of names and the number on a group pin have automated tests; the rest was tried in a test browser. Place names on the map are not escaped; they are sample data today and must be escaped before real place data arrives.

## Not tested

No test names these requirements yet.

- SEA-01 Samples never mix with real listings
- SEA-02 Loading failure
- SEA-03 The map never holds the search up
- SEA-04 Contact is asked for on open
- SEA-06 Starting view
- SEA-07 Kind filter
- SEA-08 Bedroom filter
- SEA-09 Shared beds are not shown
- SEA-10 Price slider ends
- SEA-11 Homes with no price
- SEA-12 Amenity filters
- SEA-13 A balcony counts as a yard
- SEA-14 Clearing the filters
- SEA-15 Text box
- SEA-18 Cards are drawn in steps
- SEA-19 Nothing matches
- SEA-20 A way out of no matches
- SEA-21 Grouped pins open
- SEA-22 Rough pins look rough
- SEA-23 Search page address
- SEA-24 Listing address
- SEA-25 Ways to reach
- SEA-26 Zalo on the listing page
- SEA-27 Unknown is not no
- SEA-28 Report buttons
- SEA-29 Thanks at once
- SEA-30 A failed report can be sent again
- SEA-31 Samples have no report buttons

## What it is made of

| Screen or part | Code |
| --- | --- |
| Front page | `home/` |
| Search page, list, filters | `search/Search.jsx`, `Results.jsx`, `Filters.jsx` |
| Map and pins | `search/map.js`, `search/pin-html.js` |
| Listing sheet and page | `search/Room.jsx`, `Detail.jsx` |
| Loading real listings | `search/api.js`, `main.jsx` |

It needs [Listings search](../backend/listings.md), [Reports and removal](../backend/moderation.md), [Pin placer](pin-placer.md), [Sentence search](sentence-search.md), [Saved](saved.md).

## Decisions

### Draw 30 cards at a time

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | There are hundreds of listings. |
| Chosen | 30 at a time: stays smooth and is simple |
| Evidence | none recorded |
| Cost to us | more are drawn as you scroll |
| Who | Claude |
| Look again when | listings reach the thousands |

| Option | For | Against |
| --- | --- | --- |
| 30 at a time | stays smooth and is simple | more are drawn as you scroll |
| Draw all, or load by map square | not recorded | not recorded |

### Hide invented nearby places next to real listings

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Places has no real data yet. |
| Chosen | Hide them: they would look real |
| Evidence | none recorded |
| Cost to us | real mode shows no places |
| Who | Claude |
| Look again when | Places has real data |

| Option | For | Against |
| --- | --- | --- |
| Hide them | they would look real | real mode shows no places |
| Keep showing them | not recorded | not recorded |

### Hide the front page row of homes while none has a photo

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | All old photo links had expired. |
| Chosen | Hide the row: an empty row looks broken |
| Evidence | none recorded |
| Cost to us | the front page shows less |
| Who | Claude |
| Look again when | photos work |

| Option | For | Against |
| --- | --- | --- |
| Hide the row | an empty row looks broken | the front page shows less |
| Show empty pictures | not recorded | not recorded |

### A price slider pushed to its end sets no limit

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some homes are cheaper or dearer than the slider goes. |
| Chosen | No limit at the end: cheap and dear homes are not lost |
| Evidence | none recorded |
| Cost to us | the end label is not a true limit |
| Who | Claude |
| Look again when | the slider range changes |

| Option | For | Against |
| --- | --- | --- |
| No limit at the end | cheap and dear homes are not lost | the end label is not a true limit |
| Keep the slider limits | not recorded | not recorded |

### The yard filter matches balcony or yard

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The data has one field for both. |
| Chosen | Match either: it is the only field there is |
| Evidence | none recorded |
| Cost to us | a balcony counts as a yard |
| Who | Claude |
| Look again when | the fields are split |

| Option | For | Against |
| --- | --- | --- |
| Match either | it is the only field there is | a balcony counts as a yard |
| Drop the filter | not recorded | not recorded |

### The Zalo button opens a chat with the post phone number

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts give a number, not a Zalo link. |
| Chosen | Open a chat: most numbers use Zalo (not checked) |
| Evidence | none recorded |
| Cost to us | some chats will be dead |
| Who | Claude |
| Look again when | visitors report dead chats |

| Option | For | Against |
| --- | --- | --- |
| Open a chat | most numbers use Zalo (not checked) | some chats will be dead |
| Hide the button | not recorded | not recorded |

### A post without a number offers to message the poster

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some posts give no number. |
| Chosen | Offer the poster link: there is still a way to reach them |
| Evidence | none recorded |
| Cost to us | the link leaves the site |
| Who | Claude |
| Look again when | never |

| Option | For | Against |
| --- | --- | --- |
| Offer the poster link | there is still a way to reach them | the link leaves the site |
| Hide the button | not recorded | not recorded |

### Report buttons only next to real listings, with thanks shown at once

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The sample site has no server. |
| Chosen | Real only, thank at once: the samples have no server; nobody should wait on a tap |
| Evidence | none recorded |
| Cost to us | a failed send shows after the thanks |
| Who | Claude |
| Look again when | reports get lost |

| Option | For | Against |
| --- | --- | --- |
| Real only, thank at once | the samples have no server; nobody should wait on a tap | a failed send shows after the thanks |
| Buttons on the sample site; wait for the server before thanking | not recorded | not recorded |

### A group pin shows only its number

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | A pin for several homes wore the icon of one of them, with the count in a small badge. |
| Chosen | The number where the icon was: a group is not one kind of home |
| Evidence | the owner asked for it |
| Cost to us | a group does not say which kinds it holds |
| Who | Owner |
| Look again when | visitors need to tell rooms from houses before opening a group |

| Option | For | Against |
| --- | --- | --- |
| The number in the pin head | one thing to read | the kinds are hidden until opened |
| Keep the icon and the badge | shows one kind | reads as one home of that kind |
