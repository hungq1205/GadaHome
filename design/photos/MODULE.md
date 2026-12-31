# Photos

## What is it?

| At a glance |  |
| --- | --- |
| Job | Keeps the picture links of a post and says which still work |
| Not its job | Downloading pictures |
| ID | PHO |
| Used by | Pipeline, Listings search |
| Code | `backend/src/photos/` |

## How does it flow?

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

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PHO-R1 | Be the only code that writes `media` | links-only | SYS-T7 | — | ✅ |
| PHO-R2 | Never give a link after its end | PHO-M2 | SRCH-T1 | — | ✅ |
| PHO-R3 | Give at most 8 links for a listing, the newest post by date first | PHO-M2 | — | — | 🟡 |
| PHO-R4 | Skip a photo that has no image link | PHO-M1 | — | — | 🟡 |
| PHO-R5 | Download nothing | links-only | — | PHO-D1 | 🟡 |

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `links-only` | yes | always | the only version |

One level down: [links-only](links-only/DESIGN.md). It reads which posts a listing came from, written by Pipeline.

## Why this way?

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
