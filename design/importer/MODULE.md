# Importer

## What is it?

| At a glance |  |
| --- | --- |
| Job | Loads posts that were already collected and labelled |
| Not its job | Collecting or reading posts |
| ID | IMP |
| Used by | the owner, by hand (`npm run import`) |
| Code | `backend/src/importer/` |

## How does it flow?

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

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| IMP-R1 | Send every labelled post through the Pipeline and only reshape the data | IMP-M1 | IMP-T1 | — | ✅ |
| IMP-R2 | Be safe to run again: posts already in are skipped | Pipeline | IMP-T1 | — | ✅ |
| IMP-R3 | Send posts oldest first, counting an undated post as oldest | IMP-M2 | — | — | 🟡 |
| IMP-R4 | When the collected post has the app's own id, use it with source `facebook`; else the label's source and row | IMP-M1 | — | — | 🟡 |
| IMP-R5 | After a run, take listings older than 30 days off the map at once | IMP-M3 | — | — | 🟡 |

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `labelled-file` | yes | run by hand | the only version, until the Scanner sends posts |

One level down: [labelled-file](labelled-file/DESIGN.md). It needs Pipeline and Expiry.

## Why this way?

No choices about the promise. It is a stand-in until the Scanner exists.
