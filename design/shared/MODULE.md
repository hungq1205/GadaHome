# Shared

Job: the database connection, the migrations and a counter that limits requests. Not a module: every module may use it.

## Takes and gives

Takes `DATABASE_URL`. Gives a connection pool, and `migrate`, which runs each file in `backend/migrations/` once.

## When it fails

A migration is undone as a whole.

## Rules every version follows

No business rules here.

## Decisions

### 2026-12-30 Plain SQL migration files run by our own few lines
Passed over: a migration library or an ORM
Why: one less thing to learn and update
Who: Claude chose it
Look again when: undoing a migration is needed
