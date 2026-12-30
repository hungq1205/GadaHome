# Shared

Job: the database connection and the migrations. Every module may use it.
Takes: `DATABASE_URL`.
Gives: a connection pool, and `migrate`, which runs each file in `backend/migrations/` once.
When it fails: a migration is rolled back as a whole.
Rules it keeps: no business rules here.
