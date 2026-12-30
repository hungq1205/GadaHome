# Reports and removal: owner-queue

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Reports and removal](../MODULE.md): reports wait for the owner |
| ID | REP |
| In use | yes |
| Code | `backend/src/reports/owner-queue/` |

## How does it flow?

```mermaid
flowchart LR
  p[/report/] --> l[count this visitor] --> s{listing shown?} --> t[(reports table)] --> q[/owner's queue/]
  l -. too many .-> e[/429/]:::fail
  s -. no .-> n[/404/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REP-M1 | Add the report only for a published listing, and write nothing else | `reports.ts` | REP-T1 | — | ✅ |
| REP-M2 | At most 20 open reports for each reason on a listing | `reports.ts` | REP-T2 | — | ✅ |
| REP-M3 | Compare numbers as digits only, with a leading 84 written as 0 | `reports.ts` | REP-T3 | REP-D3 | ✅ |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `reports.ts` | the request and the owner's answers |
| `reports`, `blocked_phones` tables | written only here |

## Why this way?

### REP-D3 Numbers are compared with spaces and +84 removed

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The same number is written many ways. |
| Chosen | Compare digits: the same number is written many ways |
| Evidence | none recorded |
| Cost to us | none known |
| Who | Claude |
| Look again when | never |

| Option | For | Against |
| --- | --- | --- |
| Compare digits | the same number is written many ways | none known |
| Compare as written | not recorded | not recorded |
