# Runner

## What is it?

| At a glance |  |
| --- | --- |
| Job | Runs work in the background and tries again when it fails |
| Not its job | Knowing anything about listings |
| ID | RUN |
| Used by | the start-up file (daily expiry) |
| Code | `backend/src/runner/` |

## How does it flow?

```mermaid
flowchart LR
  j[/kind, key, data/] --> w[wait] --> t[take the oldest due] --> h[run its handler] --> d[/done/]
  h -. error .-> r[/wait longer, try again/]:::fail
  r -. fifth time .-> f[/failed, kept with the error/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Call | Takes | Gives |
| --- | --- | --- |
| `enqueue(db, kind, key, payload)` | text, text, any JSON (may be left out) | nothing |
| `workOne(db, handlers)` | a handler for each kind | `true` when a job was run |
| `start(db, handlers, { daily, pause })` | kinds to ask for once a day, milliseconds between looks | `{ stop() }` |

**Example** (made-up): `enqueue("hello", "a")` twice, then work: the handler runs once.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| RUN-R1 | Make one job for one kind and key, however often it is asked | RUN-M1 | RUN-T1 | — | ✅ |
| RUN-R2 | Try a failed job again after a longer wait, and mark it failed after five tries | RUN-M2 | RUN-T1 | — | ✅ |
| RUN-R3 | Take again a job whose worker stopped | RUN-M3 | RUN-T2 | — | ✅ |
| RUN-R4 | Ask for a daily kind once per Hanoi date, however often the server restarts | RUN-M4 | — | — | 🟡 |
| RUN-R5 | Keep looking after the database was away | RUN-M4 | RUN-T3 | — | ✅ |
| RUN-R6 | Know nothing about listings; a handler must be safe to repeat | postgres-queue | — | — | 🟡 |

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `postgres-queue` | yes | always | the only version |

One level down: [postgres-queue](postgres-queue/DESIGN.md). It needs no other module.

## Why this way?

### RUN-D1 Jobs live in the same database

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some work must happen on its own, such as the daily expiry. |
| Chosen | A table: nothing more to run |
| Evidence | none recorded |
| Cost to us | it would not cope with many jobs a second |
| Who | Claude |
| Look again when | jobs reach many a second |

| Option | For | Against |
| --- | --- | --- |
| A table | nothing more to run | it would not cope with many jobs a second |
| A queue service such as Redis | not recorded | not recorded |
