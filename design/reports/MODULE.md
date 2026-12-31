# Reports and removal

## What is it?

| At a glance |  |
| --- | --- |
| Job | Takes what visitors say is wrong, and takes listings down when the owner says so |
| Not its job | Deciding by itself |
| ID | REP |
| Used by | the web app, Review, Pipeline |
| Code | `backend/src/reports/` |

## How does it flow?

```mermaid
flowchart LR
  v[/visitor's report/] --> k[keep it] --> o{owner answers}
  o -- keep --> a[/stays/]
  o -- hide --> h[/off the map/]
  o -- block --> b[/all with the number off, later posts hidden/]
  k -. unknown, or too many .-> f[/404 or 429/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Call | Takes | Gives |
| --- | --- | --- |
| `POST /listings/:id/report` | `reason`: `rented`, `wrong`, `scam` or `remove`; `note` up to 300 characters, may be left out | 202 `{ ok: true }`; 400, 404 or 429 |
| `settle(db, id, action)` | `keep`, `hide` or `block` | `{ hidden }` how many, or `null` for no such listing |
| `isBlocked(db, phones)` | list of numbers | true or false |
| `unblock(db, phones)` | list of numbers | nothing; used by Review |

`keep`, `hide` and `block` all close the listing's open reports. Past 20 open reports for one reason the answer is still 202 and the report is dropped.

**Example** (made-up): `{"reason":"rented"}` for a shown listing answers 202 and the listing stays shown.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REP-R1 | Change nothing a visitor sees because of a report alone | REP-M1 | REP-T1 | REP-D1 | ✅ |
| REP-R2 | Refuse an unknown reason with 400 and an unknown or hidden listing with 404 | REP-M1 | REP-T1 | — | ✅ |
| REP-R3 | Limit each visitor to 5 reports a minute and 20 a day | REP-M2 | — | — | 🟡 |
| REP-R4 | Never let reports of one kind crowd out a removal request | REP-M2 | REP-T2, REV-T3 | — | ✅ |
| REP-R5 | On block, hide every listing with the same numbers, and store later ones hidden | REP-M3 | REP-T3 | REP-D2 | ✅ |
| REP-R6 | Treat the same number written differently as one | REP-M3 | REP-T3 | REP-D3 | ✅ |
| REP-R7 | Lift the block when the owner puts the listing back | Review | REP-T3 | — | ✅ |
| REP-R8 | Be the only code that writes reports and blocked numbers | owner-queue | SYS-T7 | — | ✅ |

**Limits:** removal hides a listing; the collected post, with its number, stays in the database. Erasing it is not built. A blocked poster whose post has no number is not caught.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `owner-queue` | yes | every report | the only version |

One level down: [owner-queue](owner-queue/DESIGN.md). It needs Listing store.

## Why this way?

### REP-D1 The owner decides; "already rented" does not hide by itself

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked for an "already rented" button. |
| Chosen | The owner decides: anyone could empty the map with a button |
| Evidence | none recorded |
| Cost to us | a rented home stays until the owner answers |
| Who | Claude |
| Look again when | reports wait too long for the owner |

| Option | For | Against |
| --- | --- | --- |
| The owner decides | anyone could empty the map with a button | a rented home stays until the owner answers |
| Hide after one report, or after several | not recorded | not recorded |

### REP-D2 Blocking a number also hides its other listings

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | One person can have several listings. |
| Chosen | Hide them all: a person asking to be removed means all of it; each can be put back |
| Evidence | none recorded |
| Cost to us | an agent's many listings go at once |
| Who | Claude |
| Look again when | agents with many listings get reported |

| Option | For | Against |
| --- | --- | --- |
| Hide them all | a person asking to be removed means all of it; each can be put back | an agent's many listings go at once |
| Hide only the reported one | not recorded | not recorded |
