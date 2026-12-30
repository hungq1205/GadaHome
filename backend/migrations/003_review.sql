-- What a person changed by hand. No foreign key: it must outlive the listing row, so a rebuild can put it back.
CREATE TABLE IF NOT EXISTS overrides (
  listing_id  bigint PRIMARY KEY,
  change      jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- What visitors say is wrong with a listing.
CREATE TABLE IF NOT EXISTS reports (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id  bigint NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('rented', 'wrong', 'scam', 'remove')),
  note        text,
  open        boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_open ON reports (listing_id) WHERE open;

-- Numbers whose owner asked to be taken down. A later post with one of them is stored hidden.
CREATE TABLE IF NOT EXISTS blocked_phones (
  phone       text PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now()
);
