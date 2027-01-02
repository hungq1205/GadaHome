# Search page and front page: notes

What it must do is in [the spec](../../openspec/specs/web/search/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  l[/samples, data files, or the backend/] --> f[front page and search page] --> d[/list, map, listing page/]
  d -- open a listing --> c[/contact and post text/]
  l -. cannot load .-> e[/says so, offers retry/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** cards from [Listings search](../backend/listings.md) and places from [Places](../backend/places.md) when `VITE_API_URL` is set (`--mode real`). Else `data/homes.json` and `data/places.json` beside the site, when they are there ([data files](../data-files.md), makeshift). Else the samples. What the visitor types, taps and drags. **Comes out:** what the visitor sees; a report to [Reports and removal](../backend/moderation.md).

Addresses: `#/` the front page, `#/search`, `#/search/room` or `/house`, and `#/search/room/<id>` for one listing's page. The first view shows houses up to 25 million only, so rooms appear after choosing them.

**Example** (made-up): with a price slider at its top end, a home at 60 triệu still shows.

## Known gaps and limits

**Limits:** no agreed speed limit, not measured on a real phone. Only the escaping of names, the number on a group pin and which places are drawn have automated tests; the rest was tried in a test browser. Place names are cleaned of `<>"` when they are read, because the map builds its markers from text.

**Limits:** a homes file holds every phone number and post text, so a site built with one must not be published. Homes from a file do not expire, and a number blocked in the database is not checked against it: whoever writes the file leaves those out.

**Measured** on 1 January 2027 with made-up data of the export's size (2,349 homes, 21,551 places), in a test browser: the page showed in about 1 second, and each zoom step and opening a place took under half a second. Before places were drawn only where looked at, it took 8 seconds, and a zoom up to 28. With the processor slowed 4 times: 6 seconds to show, 1.2 to change the kind of home; every home still has its own marker. Not tried on a real phone.

## Not tested

No test names these requirements yet.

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
| Map and pins | `search/map.js`, `search/pin-html.js`, `search/place-pins.js` |
| Listing sheet and page | `search/Room.jsx`, `Detail.jsx` |
| Loading real listings | `search/api.js`, `search/feed.js`, `main.jsx` |

It needs [Listings search](../backend/listings.md), [Reports and removal](../backend/moderation.md), [Places](../backend/places.md), the file check in [Shared code](../backend/shared.md), [Pin placer](pin-placer.md), [Sentence search](sentence-search.md), [Saved](saved.md).

## Decisions

### Draw only the places in view, thinned when there are many

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | 21,551 places made the page freeze. |
| Chosen | Markers only in view; with over 300 places, from zoom 14 and one to each 100 pixel square until zoom 17 |
| Who | Claude |
| Look again when | the owner wants places seen from further out |

Passed over: drawing on a canvas, which would redo the pins' look; a clustering library, whose count bubbles look like home groups.

### Each place has its own marker, from close up when there are many

|  |  |
| --- | --- |
| Date | 2027-01-02 |
| Situation | The owner said place markers should not be grouped. This replaces the thinning in the decision above. |
| Chosen | Every place in view has its own marker; with over 300 places, from zoom 16 |
| Who | the owner (no grouping), Claude (the zoom) |
| Look again when | the owner wants places seen from further out |

Passed over: every place in view from zoom 12, which took seconds and hid the map in a dense area.

### Data files until the site reads the database

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | The owner wants collected homes on the site now, and the database connection later. |
| Chosen | Read two JSON files beside the site: a makeshift first version |
| Who | the owner |
| Look again when | the site reads the database, or goes online |

Passed over: making the site depend on the backend now.

### Real places replace the samples, and show only what is known

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | Places can now be real. This replaces hiding all places next to real listings. |
| Chosen | Show real places with their known facts; the sample descriptions of a kind stay with the samples |
| Who | Claude |
| Look again when | places carry their own descriptions |

Passed over: showing the sample descriptions, which would claim things nobody checked.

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
