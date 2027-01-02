-- Five more facts of a home, and the places around homes.
ALTER TABLE listings
  ADD COLUMN private_kitchen  boolean,
  ADD COLUMN parking_fee      integer CHECK (parking_fee >= 0),      -- dong per month, 0 = free
  ADD COLUMN contract_months  smallint CHECK (contract_months > 0),
  ADD COLUMN lease_takeover   boolean,
  ADD COLUMN short_stay       boolean;

-- A place near homes. Never deleted, only hidden, so what a person changed can live on its own row.
CREATE TABLE places (
  id          bigint PRIMARY KEY,                -- made from source and source_id, so a reload finds it again
  source      text NOT NULL,                     -- 'osm', 'overture', 'crawl', 'owner'
  source_id   text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('gym', 'school', 'market', 'coffee', 'bus', 'pharmacy')),
  name        text NOT NULL,
  address     text,
  district    text,
  geom        geometry(Point, 4326) NOT NULL,
  facts       jsonb NOT NULL DEFAULT '{}',       -- what the site can show beyond the name, as text
  shown       boolean NOT NULL DEFAULT true,
  by_hand     jsonb,                             -- what a person changed; null = untouched
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_id)
);
CREATE INDEX places_shown ON places USING gist (geom) WHERE shown;
