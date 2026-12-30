# Expiry

## What is it?

| At a glance |  |
| --- | --- |
| Job | Decides when a listing is too old to show |
| Not its job | Writing the change (Listing store does) |
| ID | EXP |
| Used by | the Runner once a day, the Importer after a run |
| Code | `backend/src/expiry/` |

## How does it flow?

```mermaid
flowchart LR
  d[/today/] --> a{newest post older than 30 days?} -- yes --> x[/off the map/]
  a -- no --> k[/stays/]
  x --> r[same words posted again] --> k
  a -. database away .-> f[/nothing changes, tried again/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `sweep(db, days)`, `days` is 30 when left out. **Comes out:** how many listings it took off.

**Example** (made-up): a listing whose newest post is 40 days old is taken off; `sweep` gives 1.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| EXP-R1 | Within a day, take off the map a listing whose newest post is older than 30 days | EXP-M1 | EXP-T1 (the sweep, not the daily run) | EXP-D1 | 🟡 |
| EXP-R2 | Bring it back when the same words are posted again | Listing store | EXP-T1 | — | ✅ |
| EXP-R3 | Never bring back a listing the owner removed | Listing store | LST-T4 | — | ✅ |
| EXP-R4 | Count a post with no date from when it was stored | EXP-M1 | EXP-T1 | — | ✅ |

**Limits:** it cannot tell that a home was rented sooner, or that a post was deleted. The collected posts are mostly from 22 to 24 December, so by about 23 January nearly all would be hidden unless new posts come in.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `daily-sweep` | yes | once a day | the only version |

One level down: [daily-sweep](daily-sweep/DESIGN.md). It needs Listing store.

## Why this way?

### EXP-D1 30 days, counted from the newest post date

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Old posts stay up after the home is taken. |
| Chosen | 30 days from the post date: a post's age is what a renter would judge |
| Evidence | none recorded |
| Cost to us | a home still free is hidden unless posted again |
| Who | the owner agreed to 30 days; Claude chose what it counts from |
| Look again when | good homes vanish, or rented ones linger |

| Option | For | Against |
| --- | --- | --- |
| 30 days from the post date | a post's age is what a renter would judge | a home still free is hidden unless posted again |
| From the day it was collected; 14 or 60 days | not recorded | not recorded |
