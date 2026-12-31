# Web app

## What is it?

| At a glance |  |
| --- | --- |
| Job | The screens: front page, search page with list and map, listing page. They connect the web modules |
| Not its job | Keeping or finding listings |
| ID | WEB |
| Used by | visitors |
| Code | `web/src/` |
| Versions | none |

## How does it flow?

```mermaid
flowchart LR
  l[/samples, or cards from Listings search/] --> f[front page and search page] --> d[/list, map, listing page/]
  d -- open a listing --> c[/contact and post text/]
  l -. cannot load .-> e[/says so, offers retry/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** cards from [Listings search](../backend/modules/listings/MODULE.md) when `VITE_API_URL` is set (`--mode real`), else the samples. What the visitor types, taps and drags. **Comes out:** what the visitor sees; a report to [Reports and removal](../backend/modules/moderation/MODULE.md).

Addresses: `#/` the front page, `#/search`, `#/search/room` or `/house`, and `#/search/room/<id>` for one listing's page. The first view shows houses of 10 to 25 million only, so rooms appear after choosing them.

**Example** (made-up): with a price slider at its top end, a home at 60 triệu still shows.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| WEB-R1 | Ask for a phone number only when a listing is opened | `api.js` | SRCH-T1 (server side only) | — | 🟡 |
| WEB-R2 | Escape names from posts before they reach the page | `pin-html.js` | WEB-T1 | — | ✅ |
| WEB-R3 | Never show sample homes or sample places beside real listings | `main.jsx`, `places.js` | — | WEB-D2 | 🟡 |
| WEB-R4 | When listings cannot load, say so and offer retry | `main.jsx` | — | — | 🟡 |
| WEB-R5 | Not wait more than 3.5 s for the map background | `map.js` | — | — | 🟡 |
| WEB-R6 | Draw cards 30 at a time | `Results.jsx` | — | WEB-D1 | 🟡 |
| WEB-R7 | Treat a price slider pushed to its end as no limit on that side | `data.js` | — | WEB-D4 | 🟡 |
| WEB-R8 | Show a home with no price only while no price is asked for | `data.js` | — | — | 🟡 |
| WEB-R9 | Offer report buttons only next to real listings, thank at once, and offer them again if sending failed | `Room.jsx` | — | WEB-D8 | 🟡 |
| WEB-R10 | Keep the search page working when nothing matches | `map.js` | — | — | 🟡 |

**Limits:** no agreed speed limit, not measured on a real phone. The screens have no automated tests; they were tried in a test browser. Place names on the map are not escaped; they are sample data today and must be escaped before real place data arrives.

## What is it made of?

| Screen or part | Code |
| --- | --- |
| Front page | `home/` |
| Search page, list, filters | `search/Search.jsx`, `Results.jsx`, `Filters.jsx` |
| Map and pins | `search/map.js`, `search/pin-html.js` |
| Listing sheet and page | `search/Room.jsx`, `Detail.jsx` |
| Loading real listings | `search/api.js`, `main.jsx` |

It needs [Listings search](../backend/modules/listings/MODULE.md), [Reports and removal](../backend/modules/moderation/MODULE.md), [Pin placer](pin-placer/MODULE.md), [Sentence search](sentence-search/MODULE.md), [Saved](saved/MODULE.md).

## Why this way?

### WEB-D1 Draw 30 cards at a time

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

### WEB-D2 Hide invented nearby places next to real listings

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

### WEB-D3 Hide the front page row of homes while none has a photo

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

### WEB-D4 A price slider pushed to its end sets no limit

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

### WEB-D5 The yard filter matches balcony or yard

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

### WEB-D6 The Zalo button opens a chat with the post phone number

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

### WEB-D7 A post without a number offers to message the poster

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

### WEB-D8 Report buttons only next to real listings, with thanks shown at once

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
