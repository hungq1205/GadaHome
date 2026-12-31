# Runner: postgres-queue

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Runner](../MODULE.md): one table of jobs |
| ID | RUN |
| In use | yes |
| Code | `backend/src/runner/postgres-queue/` |

## How does it flow?

```mermaid
flowchart LR
  t[every 10 s] --> daily[add today's daily jobs] --> take[lock one due job] --> run[run it] --> done[/done/]
  run -. error .-> back[/waiting again, or failed/]:::fail
  daily -. database away .-> log[/log it, look later/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| RUN-M1 | `(kind, key)` is unique in the table | `002_jobs.sql` | RUN-T1 | — | ✅ |
| RUN-M2 | Wait tries × tries minutes after a failure; fail at the fifth | `queue.ts` | RUN-T1 | — | ✅ |
| RUN-M3 | A taken job is held for 5 minutes, then may be taken again | `queue.ts` | RUN-T2 | — | ✅ |
| RUN-M4 | The daily key is today's date in Hanoi | `queue.ts` | — | — | 🟡 |

**Limits:** one job at a time. A job longer than 5 minutes could run twice. Done jobs are never cleared, about one a day now. Two servers at once are not tried.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `queue.ts` | adding, taking, retrying, the loop |
| `jobs` table | written only here |

## Why this way?

No choices of its own.
