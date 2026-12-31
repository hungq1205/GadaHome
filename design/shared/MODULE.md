# Shared

## What is it?

| At a glance |  |
| --- | --- |
| Job | The database connection, the migrations and a counter that limits requests |
| Not its job | Business rules. It is not a module: every module may use it |
| ID | SHR |
| Used by | all of the backend |
| Code | `backend/src/shared/` (the web has the same idea in `web/src/lib/`) |

## How does it flow?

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
| `migrate(db)` | the pool | tables up to date |
| `createLimiter()` then `check(who, { minute, day })` | a key and two limits | 0 to go ahead, else seconds to wait |
| `check.waiting(who, limit)` | the same | the wait, without counting this time |

**Example** (made-up): with a limit of 2 a minute, the third `check` for one key gives a wait above 0.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SHR-R1 | Use only shared code | all of `shared/` | SYS-T2 | — | ✅ |
| SHR-R2 | Run each migration once, whole or not at all | `migrate.ts` | SHR-T2 | SHR-D1 | ✅ |
| SHR-R3 | Not let a dropped database connection end the server | `db.ts` | SHR-T3 | — | ✅ |
| SHR-R4 | Count per key over a minute and a day | `limit.ts` | SHR-T1 | — | ✅ |
| SHR-R5 | Hold no business rules | all of `shared/` | — | — | 🟡 |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `db.ts` | the connection |
| `migrate.ts` | the migrations |
| `limit.ts` | the counter |
| `web/src/lib/` | motion, price ranges, accent removal, marker icons for the web |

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
