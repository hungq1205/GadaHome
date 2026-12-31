-- Taking accents off, so posts can be searched without typing them.
CREATE EXTENSION IF NOT EXISTS unaccent;

-- The source's own number for the group. A name can change, the number does not.
ALTER TABLE raw_posts ADD COLUMN group_id text;
-- When the words were replaced by an update. Empty while they are the first ones.
ALTER TABLE raw_posts ADD COLUMN changed_at timestamptz;
-- last_seen_at of a first post is the newest time it or a copy of it was seen.
CREATE INDEX raw_posts_newest ON raw_posts (last_seen_at DESC, id DESC) WHERE duplicate_of IS NULL;
CREATE INDEX raw_posts_copies ON raw_posts (duplicate_of) WHERE duplicate_of IS NOT NULL;

-- One row for every time a post was crawled.
CREATE TABLE sightings (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  raw_post_id  bigint NOT NULL REFERENCES raw_posts (id) ON DELETE CASCADE,
  group_id     text,
  group_name   text,
  seen_at      timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('new', 'update', 'duplicate')),
  UNIQUE (raw_post_id, seen_at)                       -- the same crawl taken in twice counts once
);
CREATE INDEX sightings_seen_at ON sightings (seen_at);

-- What a post said before an update, and what was read from it then.
CREATE TABLE post_versions (
  sighting_id  bigint PRIMARY KEY REFERENCES sightings (id) ON DELETE CASCADE,   -- the update that replaced it
  body         text NOT NULL,
  kind         text NOT NULL,
  output       jsonb NOT NULL
);

-- Posts taken before this have one sighting each: when they were stored.
INSERT INTO sightings (raw_post_id, group_name, seen_at, kind)
  SELECT id, group_name, first_seen_at, CASE WHEN duplicate_of IS NULL THEN 'new' ELSE 'duplicate' END FROM raw_posts;
UPDATE raw_posts r SET last_seen_at = greatest(r.last_seen_at, (SELECT max(c.first_seen_at) FROM raw_posts c WHERE c.duplicate_of = r.id))
  WHERE EXISTS (SELECT 1 FROM raw_posts c WHERE c.duplicate_of = r.id);
