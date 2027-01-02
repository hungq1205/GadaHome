# Places: notes

What it must do is in [the spec](../../openspec/specs/backend/places/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  f[/places file/] --> c[check] --> s[(places)] --> g[/GET /places/]
  o[/add or change by hand/] --> s
  c -. broken entry .-> x[/left out, with the reason/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Call | Takes | Gives |
| --- | --- | --- |
| `loadPlaces(db, file)`, or `npm run load:places -- <file>` | a places file ([data files](../data-files.md)) | `{ added, updated, rejected }` |
| `addPlace(db, place)` | `kind`, `name`, `lat`, `lon`, maybe `address`, `district`, `facts` | the new number |
| `changePlace(db, id, change)` | any of `kind`, `name`, `address`, `district`, `lat` with `lon`, `shown` | `false` when there is no such place |
| `GET /places` | nothing | the shown places, in the shape of a places file, at most 100,000 (20,000 until the real list passed that on 2 January) |

**Example** (made-up): a file with one school and one entry with no point gives `added: 1` and one rejected. Loading it again gives `updated: 1`.

## How it works inside

- A place's number is the first 13 hex digits of SHA-256 of source and source id
- A load inserts or updates by that number, then applies what was changed by hand (`by_hand`) on top
- Names, addresses and districts lose phone numbers and `<>"`, because the map builds its markers from text

## Known gaps and limits

**Limits:** the same place from two maps is stored twice; hide one by hand. A place that a newer file leaves out stays. There is no page to change places here: nothing calls `addPlace` or `changePlace` yet. The dashboard's Map tab is being built separately and writes the file.

The website draws only the places in view ([search notes](../web/search.md)). It still downloads the whole file.

## What it is made of

| File | What it holds | ID |
| --- | --- | --- |
| `store.ts` | the only writing of `places` | PLS |
| `load.ts`, `load-cli.ts` | a places file into the table | PLL |
| `routes.ts` | `GET /places` | PLR |

It needs only shared code. The request limit is the server's, which Listings creates.

## Decisions

### What a person changed is kept on the place itself

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | Map data will be loaded again, and the owner's corrections must stay. |
| Chosen | A column on the row: places are never deleted, only hidden |
| Who | Claude |
| Look again when | places start being deleted |

Passed over: a separate table of changes, as listings have.

### Five kinds only

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | Maps hold many kinds of place. |
| Chosen | `gym`, `school`, `market`, `coffee`, `bus`, and `pharmacy` since 2 January: the ones the site can draw |
| Who | Claude |
| Look again when | the owner wants another kind on the map |

Passed over: any text as a kind, which the site could not draw.
