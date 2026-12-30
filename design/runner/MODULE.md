# Runner

Job: run work in the background and try again when it fails. It knows nothing about listings.

## Takes and gives

Takes a kind of job, a key and a little data, plus a handler for each kind. A kind can be asked for once a day.

## When it fails

A failed job waits longer each time and is marked failed after five tries. It stays in the table with its last error.

## Rules every version follows

Asking twice for the same kind and key makes one job. A handler may run more than once, so it must be safe to repeat. A job whose worker stopped is taken again.

## Needs

No other module.

## Tests every version must pass

`backend/test/owner.test.ts` (asked twice runs once, a failing job waits and ends as failed).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `postgres-queue` | yes | always | the only version |

## Decisions

### 2026-12-30 Jobs live in the same database
Passed over: a queue service such as Redis
Why: nothing more to run
Who: Claude chose it
Look again when: jobs reach many a second
