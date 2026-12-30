# Pipeline

## What is it?

| At a glance |  |
| --- | --- |
| Job | Holds the order of the steps for one post |
| Not its job | Doing another module's work (locating, the publish rule, photos, blocking, writing listings) |
| ID | PIPE |
| Used by | Importer; later the Scanner and posting by users |
| Code | `backend/src/pipeline/` |

## How does it flow?

```mermaid
flowchart LR
  p[/post and what was read/] --> k[keep the post] --> ph[keep photo links] --> r{same words seen?}
  r -- yes --> j[join that listing, renew its date] --> o[/outcome/]
  r -- no --> loc[locate each home] --> rule[decide if shown] --> st[store] --> o
  k -. already in .-> s[/skipped/]:::fail
  st -. any error .-> u[/nothing of the post kept/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `createPipeline(db, mapNames)` gives `take(post)`.

| Field | Type | May be `null` |
| --- | --- | --- |
| `source`, `sourceId`, `text`, `kind`, `extractor` | text | no |
| `url`, `group`, `poster`, `posterUrl`, `postedAt` | text | yes |
| `photos` | list of `{ page, image }` | may be empty |
| `units` | list of homes | may be empty |

**Comes out:** `{ skipped, repost, published, review, blocked }`.

**Example** (made-up): a new post with one room at a known street and a phone number gives `published: 1`. The same post again gives `skipped: true`.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PIPE-R1 | Keep the post as collected, and what was read from it | PIPE-M1 | PIPE-T1 | — | ✅ |
| PIPE-R2 | Store all of one post or none of it | PIPE-M2 | PIPE-T2 | PIPE-D2 | ✅ |
| PIPE-R3 | Do nothing for a post already in | PIPE-M1 | IMP-T1 | — | ✅ |
| PIPE-R4 | Join a word-for-word repeat to the first listing and renew its date | PIPE-M3 | IMP-T1 | PIPE-D3 | ✅ |
| PIPE-R5 | Store only houses, rooms and shared beds as listings | PIPE-M4 | — | — | 🟡 |
| PIPE-R6 | Store a home with a blocked number as hidden | PIPE-M4 | REP-T3 | — | ✅ |
| PIPE-R7 | Run the steps in one order: keep, record, photos, join or else locate, decide, store | in-order | — | PIPE-D1 | 🟡 |

**Limits:** two identical posts handled at the same moment could both become listings. The extractor is not called: its output arrives with the post.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `in-order` | yes | every new post | the only version |

One level down: [in-order](in-order/DESIGN.md). It needs Locator, Publish rule, Listing store, Photos, Reports and removal.

## Why this way?

### PIPE-D1 The order of the steps is a module of its own

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked whether the part that connects the others is a module too. |
| Chosen | A module of its own: the Scanner and posting by users will need the same order |
| Evidence | none recorded |
| Cost to us | one more module |
| Who | Claude |
| Look again when | never |

| Option | For | Against |
| --- | --- | --- |
| A module of its own | the Scanner and posting by users will need the same order | one more module |
| Leave it inside the Importer | not recorded | not recorded |

### PIPE-D2 All of one post is stored at once

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Every step is quick today. |
| Chosen | One transaction: every step is quick today |
| Evidence | none recorded |
| Cost to us | a slow step would hold the database |
| Who | Claude |
| Look again when | the Extractor is connected, which is slow and can fail on its own |

| Option | For | Against |
| --- | --- | --- |
| One transaction | every step is quick today | a slow step would hold the database |
| A job for each step | not recorded | not recorded |

### PIPE-D3 Reposts join only when the words are identical

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Looser matching was tried on the collected data. |
| Chosen | Identical words only: a wrong merge hides a real home |
| Evidence | 30 groups and 42 listings on the collected data |
| Cost to us | the same home reworded shows twice |
| Who | Claude |
| Look again when | the Duplicate finder is built |

| Option | For | Against |
| --- | --- | --- |
| Identical words only | a wrong merge hides a real home | the same home reworded shows twice |
| Join on same phone, price and district | not recorded | 30 groups would merge, removing 42 listings, some perhaps different rooms |
