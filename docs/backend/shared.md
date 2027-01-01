# Shared code: notes

What it must do is in [the spec](../../openspec/specs/backend/shared/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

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

## How it works inside

- `(kind, key)` is unique in the table
- Wait tries × tries minutes after a failure; fail at the fifth
- A taken job is held for 5 minutes, then may be taken again
- The daily key is today's date in Hanoi

## Known gaps and limits

**Limits:** one job at a time. A job longer than 5 minutes could run twice. Done jobs are never cleared, about one a day now. Two servers at once are not tried.

## Not tested

No test names these requirements yet.

- SHA-02 Migrations run in name order
- SHA-11 Daily jobs
- SHA-13 Jobs know nothing of listings
- SHA-14 Handlers are safe to repeat

## What it is made of

| File | What it holds | ID |
| --- | --- | --- |
| `db.ts` | the connection | SHR |
| `migrate.ts` | the migrations | SHR |
| `limit.ts` | the counter | SHR |
| `runner.ts` | adding, taking and retrying jobs, the loop | RUN |
| `feed.ts` | the shape and check of the [data files](../data-files.md), used also by the website and the dashboard | FEED |
| `phones.ts` | removing phone numbers from text | PHN |

`jobs` is written only by `runner.ts`, and `migrations` only by `migrate.ts`. `web/src/lib/` holds what the web shares: motion, price ranges, accent removal and marker icons.

## Decisions

### Plain SQL migration files run by our own few lines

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

### Jobs live in the same database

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
