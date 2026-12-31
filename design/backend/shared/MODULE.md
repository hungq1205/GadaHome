# Shared

## What is it?

| At a glance |  |
| --- | --- |
| Job | The database connection, the migrations, a counter that limits requests, and a runner for background jobs |
| Not its job | Business rules. It is not a module: every module may use it |
| ID | SHR, RUN (runner) |
| Used by | all of the backend |
| Code | `backend/src/shared/` (the web has the same idea in `web/src/lib/`) |

## How does it flow?

```mermaid
flowchart LR
  m[/modules and the start-up file/] --> s[connection, migrations, limits, jobs] --> db[(PostgreSQL)]
  s -. database away .-> f[/logged, tried again/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

### Connection, migrations and limits

```mermaid
flowchart LR
  u[/DATABASE_URL/] --> c[connection pool] --> o[/used by modules/]
  m[/SQL files/] --> mg[run each once, in name order] --> o
  mg -. a file fails .-> f[/that file undone/]:::fail
  c -. connection dropped .-> l[/logged, a new one next time/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Call | Takes | Gives |
| --- | --- | --- |
| `connect(url)` | a database address, else `DATABASE_URL` | a pool; an error when there is none |
| `migrate(db)` | the pool | tables up to date: the SQL files in `backend/migrations/`, run once each in name order |
| `createLimiter()` then `check(who, { minute, day })` | a key and two limits | 0 to go ahead, else seconds to wait |
| `check.waiting(who, limit)` | the same | the wait, without counting this time |

**Example** (made-up): with a limit of 2 a minute, the third `check` for one key gives a wait above 0.

### Runner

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
| `start(db, handlers, { daily, pause })` | kinds to ask for once a day, milliseconds between looks (10 s when left out) | `{ stop() }` |

**Example** (made-up): `enqueue("hello", "a")` twice, then work: the handler runs once.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

### Connection, migrations and limits

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SHR-R1 | Use only shared code | all of `shared/` | SYS-T2 | — | ✅ |
| SHR-R2 | Run each migration once, whole or not at all | `migrate.ts` | SHR-T2 | SHR-D1 | ✅ |
| SHR-R3 | Not let a dropped database connection end the server | `db.ts` | SHR-T3 | — | ✅ |
| SHR-R4 | Count per key over a minute and a day | `limit.ts` | SHR-T1 | — | ✅ |
| SHR-R5 | Hold no business rules | all of `shared/` | — | — | 🟡 |

### Runner

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| RUN-R1 | Make one job for one kind and key, however often it is asked | RUN-M1 | RUN-T1 | — | ✅ |
| RUN-R2 | Try a failed job again after a longer wait, and mark it failed after five tries | RUN-M2 | RUN-T1 | — | ✅ |
| RUN-R3 | Take again a job whose worker stopped | RUN-M3 | RUN-T2 | — | ✅ |
| RUN-R4 | Ask for a daily kind once per Hanoi date, however often the server restarts | RUN-M4 | — | — | 🟡 |
| RUN-R5 | Keep looking after the database was away | RUN-M4 | RUN-T3 | — | ✅ |
| RUN-R6 | Know nothing about listings; a handler must be safe to repeat | `runner.ts` | — | — | 🟡 |
| RUN-M1 | `(kind, key)` is unique in the table | `002_jobs.sql` | RUN-T1 | — | ✅ |
| RUN-M2 | Wait tries × tries minutes after a failure; fail at the fifth | `runner.ts` | RUN-T1 | — | ✅ |
| RUN-M3 | A taken job is held for 5 minutes, then may be taken again | `runner.ts` | RUN-T2 | — | ✅ |
| RUN-M4 | The daily key is today's date in Hanoi | `runner.ts` | — | — | 🟡 |

**Limits:** one job at a time. A job longer than 5 minutes could run twice. Done jobs are never cleared, about one a day now. Two servers at once are not tried.

## What is it made of?

| File | What it holds | ID |
| --- | --- | --- |
| `db.ts` | the connection | SHR |
| `migrate.ts` | the migrations | SHR |
| `limit.ts` | the counter | SHR |
| `runner.ts` | adding, taking and retrying jobs, the loop | RUN |

`jobs` is written only by `runner.ts`, and `migrations` only by `migrate.ts`. `web/src/lib/` holds what the web shares: motion, price ranges, accent removal and marker icons.

## Why this way?

### SHR-D1 Plain SQL migration files run by our own few lines

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Tables change as modules are built. |
| Chosen | Our own few lines: one less thing to learn and update |
| Evidence | none recorded |
| Cost to us | undoing a migration is not supported |
| Who | Claude |
| Look again when | undoing a migration is needed |

| Option | For | Against |
| --- | --- | --- |
| Our own few lines | one less thing to learn and update | undoing a migration is not supported |
| A migration library or an ORM | not recorded | not recorded |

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
