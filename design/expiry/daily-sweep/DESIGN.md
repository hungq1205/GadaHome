# Expiry: daily-sweep

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Expiry](../MODULE.md): one update a day |
| ID | EXP |
| In use | yes |
| Code | `backend/src/expiry/daily-sweep/` |

## How does it flow?

```mermaid
flowchart LR
  r[Runner, daily] --> s[one update in the database] --> n[/count, logged/]
  s -. error .-> f[/job retried/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| EXP-M1 | Expire published listings where the post date, or else the stored date, is older than the days given | `sweep.ts` | EXP-T1 | — | ✅ |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `sweep.ts` | the 30 days and the call to Listing store |

## Why this way?

No choices of its own.
