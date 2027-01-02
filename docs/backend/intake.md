# Intake: notes

What it must do is in [the spec](../../openspec/specs/backend/intake/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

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

### Loading a homes file

`loadHomes(db, file)`, or `npm run load:homes -- <file>`, takes a [homes file](../data-files.md). The homes of one post go through the Pipeline together, with the position and map point the file gives, so nothing is located again. A post already taken is written again (`update`): its listings take the new values, and changes made by hand stay.

**Comes out:** `{ added, updated, skipped, reposts, published, review, blocked, failed, rejected }`, then how many were hidden as older than 30 days.

## How it works inside

- Build the Pipeline post from the label and the collected post; the poster link from `poster_id`
- Sort by the label's date, else the collected date, else first
- The command line run ends with the expiry sweep
- A post is known by `source` and `sourceId`; inserting it again changes nothing
- Everything for one post runs between `BEGIN` and `COMMIT`
- Same words = same SHA-256 after lower case and single spaces
- For each home: locate, ask if a number is blocked, apply the publish rule, store, link to the post

## Known gaps and limits

**Limits:** a home that a newer homes file leaves out stays until it expires. A repost in a homes file writes its values onto the homes it joined, by their positions in the post. The words of a post stay as first collected.

**Limits:** two identical posts handled at the same moment could both become listings. The extractor is not called: its output arrives with the post.

**Not tried:** joining on real reposts, because the collected data has none. Intake checks and the Duplicate finder are not built.

## Not tested

No test names these requirements yet.

- INT-02 Oldest posts first
- INT-03 Post identity
- INT-05 Import ends with a sweep
- INT-10 Only homes become listings

## What it is made of

| File | What it holds | ID |
| --- | --- | --- |
| `pipeline.ts` | the order of the steps for one post | PIPE |
| `import.ts` | joining the two files and reshaping a post | IMP |
| `import-cli.ts` | the command line run, ending with the expiry sweep | IMP |
| `load.ts`, `load-cli.ts` | a homes file into the Pipeline | LOAD |

`raw_posts`, `extractions` and `listing_sources` are written only by `pipeline.ts`. The Importer is makeshift, the only way in until the Scanner sends posts, and its data is not in Git because it holds names and phone numbers.

It needs Locator, Listings, and Moderation (for blocked numbers).

## Decisions

### A homes file updates what it loaded before

|  |  |
| --- | --- |
| Date | 2027-01-01 |
| Situation | The owner corrects homes in the dashboard and exports again. |
| Chosen | Write the homes again, keeping changes made on the review page and hidden or expired ones |
| Who | Claude |
| Look again when | the dashboard writes to the database itself |

Passed over: skipping a known post, as the import does, which would lose every correction.

### The order of the steps is a module of its own

Replaced on 2026-12-31: the pipeline is now part of Intake.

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

### All of one post is stored at once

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

### Reposts join only when the words are identical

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
