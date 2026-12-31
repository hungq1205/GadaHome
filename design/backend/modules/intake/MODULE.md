# Intake

## What is it?

| At a glance |  |
| --- | --- |
| Job | Gets a post into the system, step by step |
| Not its job | Collecting or reading posts, or doing another module’s work (locating, storing homes, blocking) |
| ID | IMP (importer), PIPE (pipeline) |
| Used by | the owner, by hand (`npm run import`); later the Scanner and posting by users |
| Code | `backend/src/modules/intake/` |

## How does it flow?

```mermaid
flowchart LR
  f[/labelled and collected posts/] --> imp[Importer] --> pipe[Pipeline] --> l[/homes in Listings/]
  pipe -. any error .-> u[/nothing of that post kept/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

### Importer

```mermaid
flowchart LR
  l[/labels/] --> m[match by source and row] --> s[oldest first] --> p[hand each to the Pipeline] --> c[/counts/]
  cp[/collected posts/] --> m
  n[/map names/] --> p
  p -. one post fails .-> f[/that post undone, run stops/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** three JSON files.

| File | Each item |
| --- | --- |
| labels | `source`, `source_row`, `posted_at` (may be missing), `kind`, `listings` (homes, may be missing), `text` |
| collected posts | `source`, `source_row`, and maybe `id`, `url`, `group`, `poster`, `poster_id`, `posted_at`, `photos: [{ page, image }]` |
| map names | what the Locator takes |

**Comes out:** `{ posts, skipped, reposts, published, review, blocked }`, then how many were hidden as older than 30 days.

**Example** (made-up): two labels with the same words give `posts: 2, reposts: 1, published: 1`; running again gives `skipped: 2`.

### Pipeline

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

### Importer

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| IMP-R1 | Send every labelled post through the Pipeline and only reshape the data | IMP-M1 | IMP-T1 | — | ✅ |
| IMP-R2 | Be safe to run again: posts already in are skipped | Pipeline | IMP-T1 | — | ✅ |
| IMP-R3 | Send posts oldest first, counting an undated post as oldest | IMP-M2 | — | — | 🟡 |
| IMP-R4 | When the collected post has the app's own id, use it with source `facebook`; else the label's source and row | IMP-M1 | — | — | 🟡 |
| IMP-R5 | After a run, take listings older than 30 days off the map at once | IMP-M3 | — | — | 🟡 |
| IMP-M1 | Build the Pipeline post from the label and the collected post; the poster link from `poster_id` | `import.ts` | IMP-T1 | — | ✅ |
| IMP-M2 | Sort by the label's date, else the collected date, else first | `import.ts` | — | — | 🟡 |
| IMP-M3 | The command line run ends with the expiry sweep | `import-cli.ts` | — | — | 🟡 |

### Pipeline

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PIPE-R1 | Keep the post as collected, and what was read from it | PIPE-M1 | PIPE-T1 | — | ✅ |
| PIPE-R2 | Store all of one post or none of it | PIPE-M2 | PIPE-T2 | PIPE-D2 | ✅ |
| PIPE-R3 | Do nothing for a post already in | PIPE-M1 | IMP-T1 | — | ✅ |
| PIPE-R4 | Join a word-for-word repeat to the first listing and renew its date | PIPE-M3 | IMP-T1 | PIPE-D3 | ✅ |
| PIPE-R5 | Store only houses, rooms and shared beds as listings | PIPE-M4 | — | — | 🟡 |
| PIPE-R6 | Store a home with a blocked number as hidden | PIPE-M4 | REP-T3 | — | ✅ |
| PIPE-R7 | Run the steps in one order: keep, record, photos, join or else locate, decide, store | `pipeline.ts` | — | PIPE-D1 | 🟡 |
| PIPE-M1 | A post is known by `source` and `sourceId`; inserting it again changes nothing | `pipeline.ts` | IMP-T1 | — | ✅ |
| PIPE-M2 | Everything for one post runs between `BEGIN` and `COMMIT` | `pipeline.ts` | PIPE-T2 | — | ✅ |
| PIPE-M3 | Same words = same SHA-256 after lower case and single spaces | `pipeline.ts` | IMP-T1 | — | ✅ |
| PIPE-M4 | For each home: locate, ask if a number is blocked, apply the publish rule, store, link to the post | `pipeline.ts` | REP-T3 | — | ✅ |

**Limits:** two identical posts handled at the same moment could both become listings. The extractor is not called: its output arrives with the post.

**Not tried:** joining on real reposts, because the collected data has none. Intake checks and the Duplicate finder are not built.

## What is it made of?

| File | What it holds | ID |
| --- | --- | --- |
| `pipeline.ts` | the order of the steps for one post | PIPE |
| `import.ts` | joining the two files and reshaping a post | IMP |
| `import-cli.ts` | the command line run, ending with the expiry sweep | IMP |

`raw_posts`, `extractions` and `listing_sources` are written only by `pipeline.ts`. The Importer is makeshift, the only way in until the Scanner sends posts, and its data is not in Git because it holds names and phone numbers.

It needs Locator, Listings, and Moderation (for blocked numbers).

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
