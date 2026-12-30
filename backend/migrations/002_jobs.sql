-- Background jobs. (kind, key) is unique, so asking twice for the same job does no harm.
CREATE TABLE IF NOT EXISTS jobs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind        text NOT NULL,
  key         text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}',
  state       text NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'taken', 'done', 'failed')),
  tries       integer NOT NULL DEFAULT 0,
  run_after   timestamptz NOT NULL DEFAULT now(),
  taken_until timestamptz,
  last_error  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, key)
);
CREATE INDEX IF NOT EXISTS jobs_open ON jobs (run_after) WHERE state IN ('waiting', 'taken');
